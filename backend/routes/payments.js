const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, transaction } = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { paymentLimiter } = require('../middleware/rateLimit');

const router = express.Router();

// Initialize Stripe (lazy — only if keys are configured)
let stripe = null;
function getStripe() {
  if (!stripe && process.env.STRIPE_SECRET_KEY && !process.env.STRIPE_SECRET_KEY.includes('placeholder')) {
    stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
  }
  return stripe;
}

// Map plan IDs to Stripe price amounts (in smallest currency unit — paise for INR)
const PLAN_PRICES = {
  plan_starter: { amount: 29900, currency: 'inr', name: 'Entangle Starter' },
  plan_popular: { amount: 49900, currency: 'inr', name: 'Entangle Popular' },
  plan_unlimited: { amount: 99900, currency: 'inr', name: 'Entangle Unlimited' },
};

// GET /api/payments/plans — list available subscription plans
router.get('/plans', async (req, res) => {
  try {
    const plans = await query('SELECT * FROM plans WHERE is_active = TRUE ORDER BY price_inr ASC');
    const parsed = plans.map(p => ({
      ...p,
      features: typeof p.features === 'string' ? JSON.parse(p.features) : (p.features || []),
    }));
    res.json({ plans: parsed });
  } catch (err) {
    console.error('List plans error:', err);
    res.status(500).json({ error: 'Failed to get plans' });
  }
});

// GET /api/payments/subscription — get current subscription
router.get('/subscription', authenticate, async (req, res) => {
  try {
    const subscription = await queryOne(
      `SELECT s.*, p.name as plan_name, p.display_name, p.spins_per_day, p.price_inr, p.features
       FROM subscriptions s JOIN plans p ON s.plan_id = p.id
       WHERE s.user_id = ? AND s.status = 'active' AND s.expires_at > NOW()
       ORDER BY s.created_at DESC LIMIT 1`,
      [req.user.id]
    );

    if (!subscription) {
      return res.json({ subscription: null, plan: 'free' });
    }

    res.json({
      subscription: {
        ...subscription,
        features: typeof subscription.features === 'string' ? JSON.parse(subscription.features) : subscription.features,
      },
    });
  } catch (err) {
    console.error('Get subscription error:', err);
    res.status(500).json({ error: 'Failed to get subscription' });
  }
});

// POST /api/payments/create-order — create Stripe Checkout Session or demo order
router.post('/create-order', authenticate, paymentLimiter, async (req, res) => {
  try {
    const { planId } = req.body;
    if (!planId) {
      return res.status(400).json({ error: 'Plan ID required' });
    }

    const plan = await queryOne('SELECT * FROM plans WHERE id = ? AND is_active = TRUE', [planId]);
    if (!plan) {
      return res.status(404).json({ error: 'Plan not found' });
    }

    // Check if user already has an active subscription
    const existingSub = await queryOne(
      "SELECT id FROM subscriptions WHERE user_id = ? AND status = 'active' AND expires_at > NOW()",
      [req.user.id]
    );
    if (existingSub) {
      return res.status(400).json({ error: 'You already have an active subscription. Cancel it first to switch plans.' });
    }

    const st = getStripe();
    const priceInfo = PLAN_PRICES[plan.id];
    let stripeSession = null;
    let isDemoMode = !st;

    if (st && priceInfo) {
      // Production: create real Stripe Checkout Session
      stripeSession = await st.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [{
          price_data: {
            currency: priceInfo.currency,
            product_data: { name: priceInfo.name, description: `${plan.spins_per_day} spins per day for 30 days` },
            unit_amount: priceInfo.amount,
          },
          quantity: 1,
        }],
        mode: 'payment',
        success_url: `${process.env.FRONTEND_URL || 'http://localhost:8081'}?payment=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.FRONTEND_URL || 'http://localhost:8081'}?payment=cancelled`,
        metadata: {
          userId: req.user.id,
          planId: plan.id,
        },
        customer_email: req.user.email,
      });
    }

    // Create payment record
    const paymentId = uuidv4();
    const orderId = stripeSession?.id || `demo_${paymentId.slice(0, 8)}`;
    await query(
      `INSERT INTO payments (id, user_id, razorpay_order_id, amount_inr, currency, status)
       VALUES (?, ?, ?, ?, 'INR', 'created')`,
      [paymentId, req.user.id, orderId, plan.price_inr]
    );

    res.json({
      orderId,
      paymentId,
      amount: plan.price_inr * 100,
      currency: 'INR',
      plan: {
        id: plan.id,
        name: plan.name,
        displayName: plan.display_name,
        price: plan.price_inr,
        spinsPerDay: plan.spins_per_day,
      },
      stripeSessionId: stripeSession?.id || null,
      stripeUrl: stripeSession?.url || null,
      stripePublishableKey: process.env.STRIPE_PUBLISHABLE_KEY || null,
      isDemoMode,
    });
  } catch (err) {
    console.error('Create order error:', err);
    res.status(500).json({ error: 'Failed to create payment order' });
  }
});

// POST /api/payments/verify — verify payment and activate subscription
router.post('/verify', authenticate, async (req, res) => {
  try {
    const { stripeSessionId, planId } = req.body;
    // Determine demo mode server-side only — never trust client
    const st = getStripe();
    const isDemoMode = !st;

    const plan = await queryOne('SELECT * FROM plans WHERE id = ? AND is_active = TRUE', [planId]);
    if (!plan) {
      return res.status(404).json({ error: 'Plan not found' });
    }

    // Verify that a payment record exists for this user and session
    const orderId = stripeSessionId || '';
    const paymentRecord = await queryOne(
      "SELECT id FROM payments WHERE user_id = ? AND razorpay_order_id = ? AND status = 'created'",
      [req.user.id, orderId]
    );
    if (!paymentRecord && !isDemoMode) {
      return res.status(403).json({ error: 'No matching payment record found for this user' });
    }

    // Verify Stripe session if not demo
    if (st && stripeSessionId) {
      const session = await st.checkout.sessions.retrieve(stripeSessionId);
      if (session.payment_status !== 'paid') {
        await query(
          "UPDATE payments SET status = 'failed', error_description = ? WHERE razorpay_order_id = ?",
          [`Payment not completed: ${session.payment_status}`, stripeSessionId]
        );
        return res.status(400).json({ error: 'Payment not completed' });
      }
      // Verify session belongs to this user via metadata
      if (session.metadata?.userId !== req.user.id) {
        return res.status(403).json({ error: 'Payment session does not belong to this user' });
      }
    }

    // Activate subscription inside transaction
    const result = await transaction(async (conn) => {
      // Cancel any existing active subscription
      await conn.execute(
        "UPDATE subscriptions SET status = 'cancelled', cancelled_at = NOW() WHERE user_id = ? AND status = 'active'",
        [req.user.id]
      );

      // Create subscription
      const subId = uuidv4();
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + (plan.duration_days || 30));

      const paymentRef = stripeSessionId || 'demo_payment';
      await conn.execute(
        `INSERT INTO subscriptions (id, user_id, plan_id, status, razorpay_payment_id, started_at, expires_at)
         VALUES (?, ?, ?, 'active', ?, NOW(), ?)`,
        [subId, req.user.id, plan.id, paymentRef, expiresAt]
      );

      // Update payment status
      await conn.execute(
        "UPDATE payments SET status = 'captured', razorpay_payment_id = ?, subscription_id = ? WHERE razorpay_order_id = ?",
        [paymentRef, subId, stripeSessionId || 'demo_order']
      );

      // Update spin balance — set premium spins
      await conn.execute(
        `UPDATE spin_balances SET premium_spins_today = ?, premium_spins_used_today = 0, last_daily_reset = CURDATE()
         WHERE user_id = ?`,
        [plan.spins_per_day, req.user.id]
      );

      return { subscriptionId: subId, expiresAt };
    });

    // Track analytics
    await query(
      'INSERT INTO analytics_events (id, user_id, event_type, event_data) VALUES (?, ?, ?, ?)',
      [uuidv4(), req.user.id, 'subscription_activated', JSON.stringify({
        planId: plan.id,
        planName: plan.name,
        amount: plan.price_inr,
        provider: !st ? 'demo' : 'stripe',
      })]
    );

    res.json({
      message: `Welcome to Entangle ${plan.display_name}!`,
      subscription: {
        id: result.subscriptionId,
        plan: plan.display_name,
        spinsPerDay: plan.spins_per_day,
        expiresAt: result.expiresAt,
        features: typeof plan.features === 'string' ? JSON.parse(plan.features) : plan.features,
      },
    });
  } catch (err) {
    console.error('Verify payment error:', err);
    res.status(500).json({ error: 'Failed to verify payment' });
  }
});

// POST /api/payments/cancel — cancel subscription
router.post('/cancel', authenticate, async (req, res) => {
  try {
    const subscription = await queryOne(
      "SELECT id FROM subscriptions WHERE user_id = ? AND status = 'active'",
      [req.user.id]
    );

    if (!subscription) {
      return res.status(404).json({ error: 'No active subscription found' });
    }

    await query(
      "UPDATE subscriptions SET status = 'cancelled', cancelled_at = NOW(), auto_renew = FALSE WHERE id = ?",
      [subscription.id]
    );

    // Reset premium spins immediately since subscription is cancelled
    await query(
      'UPDATE spin_balances SET premium_spins_today = 0, premium_spins_used_today = 0 WHERE user_id = ?',
      [req.user.id]
    );

    res.json({ message: 'Subscription cancelled. Premium features have been removed.' });
  } catch (err) {
    console.error('Cancel subscription error:', err);
    res.status(500).json({ error: 'Failed to cancel subscription' });
  }
});

// GET /api/payments/history — payment history
router.get('/history', authenticate, async (req, res) => {
  try {
    const payments = await query(
      `SELECT p.*, pl.display_name as plan_name
       FROM payments p
       LEFT JOIN subscriptions s ON p.subscription_id = s.id
       LEFT JOIN plans pl ON s.plan_id = pl.id
       WHERE p.user_id = ?
       ORDER BY p.created_at DESC LIMIT 20`,
      [req.user.id]
    );
    res.json({ payments });
  } catch (err) {
    console.error('Payment history error:', err);
    res.status(500).json({ error: 'Failed to get payment history' });
  }
});

// POST /api/payments/webhook — Stripe webhook handler
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const sig = req.headers['stripe-signature'];
    const st = getStripe();

    if (!st || !sig || !process.env.STRIPE_WEBHOOK_SECRET) {
      return res.status(400).json({ error: 'Webhook not configured' });
    }

    let event;
    try {
      event = st.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
    } catch (err) {
      console.error('Webhook signature verification failed:', err.message);
      return res.status(400).json({ error: 'Invalid signature' });
    }

    console.log('Stripe webhook:', event.type);

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object;
        if (session.payment_status === 'paid') {
          // Auto-activate subscription if not already done via /verify
          const existing = await queryOne(
            "SELECT id FROM payments WHERE razorpay_order_id = ? AND status = 'captured'",
            [session.id]
          );
          if (!existing) {
            const userId = session.metadata?.userId;
            const planId = session.metadata?.planId;
            if (userId && planId) {
              const plan = await queryOne('SELECT * FROM plans WHERE id = ?', [planId]);
              if (plan) {
                await transaction(async (conn) => {
                  await conn.execute(
                    "UPDATE subscriptions SET status = 'cancelled', cancelled_at = NOW() WHERE user_id = ? AND status = 'active'",
                    [userId]
                  );
                  const subId = uuidv4();
                  const expiresAt = new Date();
                  expiresAt.setDate(expiresAt.getDate() + (plan.duration_days || 30));
                  await conn.execute(
                    `INSERT INTO subscriptions (id, user_id, plan_id, status, razorpay_payment_id, started_at, expires_at)
                     VALUES (?, ?, ?, 'active', ?, NOW(), ?)`,
                    [subId, userId, plan.id, session.id, expiresAt]
                  );
                  await conn.execute(
                    "UPDATE payments SET status = 'captured', razorpay_payment_id = ?, subscription_id = ? WHERE razorpay_order_id = ?",
                    [session.id, subId, session.id]
                  );
                  await conn.execute(
                    `UPDATE spin_balances SET premium_spins_today = ?, premium_spins_used_today = 0, last_daily_reset = CURDATE()
                     WHERE user_id = ?`,
                    [plan.spins_per_day, userId]
                  );
                });
                console.log('Webhook: auto-activated subscription for session', session.id);
              }
            }
          }
        }
        break;
      }
      case 'payment_intent.payment_failed': {
        const intent = event.data.object;
        await query(
          "UPDATE payments SET status = 'failed', error_description = ? WHERE razorpay_order_id = ?",
          [intent.last_payment_error?.message || 'Payment failed', intent.id]
        );
        break;
      }
    }

    res.json({ received: true });
  } catch (err) {
    console.error('Webhook error:', err);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

module.exports = router;
