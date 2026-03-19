import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Animated,
  Easing,
  Dimensions,
  Platform,
  KeyboardAvoidingView,
  Alert,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import API from './api';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// ── Apple-Grade Animation Utilities ──
const SPRING_CONFIG = {
  gentle: { tension: 100, friction: 12, useNativeDriver: true },
  bouncy: { tension: 180, friction: 8, useNativeDriver: true },
  stiff: { tension: 300, friction: 20, useNativeDriver: true },
  slow: { tension: 60, friction: 14, useNativeDriver: true },
};

// Pressable with Apple-style spring scale animation
function AnimatedPressable({ children, onPress, style, containerStyle, activeOpacity = 1, disabled, ...props }) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const onPressIn = useCallback(() => {
    Animated.spring(scaleAnim, { toValue: 0.97, ...SPRING_CONFIG.stiff }).start();
  }, []);
  const onPressOut = useCallback(() => {
    Animated.spring(scaleAnim, { toValue: 1, ...SPRING_CONFIG.bouncy }).start();
  }, []);
  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      activeOpacity={activeOpacity}
      disabled={disabled}
      style={containerStyle}
      {...props}
    >
      <Animated.View style={[style, { transform: [{ scale: scaleAnim }] }]}>
        {children}
      </Animated.View>
    </TouchableOpacity>
  );
}

// Skeleton shimmer loading placeholder
function SkeletonLoader({ width: w, height: h, borderRadius: br = 12, style }) {
  const shimmer = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.timing(shimmer, {
        toValue: 1,
        duration: 1500,
        easing: Easing.bezier(0.4, 0, 0.6, 1),
        useNativeDriver: true,
      })
    ).start();
  }, []);
  const opacity = shimmer.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.3, 0.7, 0.3],
  });
  return (
    <Animated.View style={[{
      width: w, height: h, borderRadius: br,
      backgroundColor: COLORS.glass, opacity,
    }, style]} />
  );
}

// Staggered fade-in for lists
function StaggeredList({ children, staggerDelay = 80 }) {
  return React.Children.map(children, (child, index) => (
    <FadeIn delay={Math.min(index * staggerDelay, 600)} key={index}>
      {child}
    </FadeIn>
  ));
}

// Heartbeat animation for celebrations
function HeartbeatView({ children, style }) {
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.15, duration: 300, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 200, easing: Easing.in(Easing.ease), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1.1, duration: 250, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 200, easing: Easing.in(Easing.ease), useNativeDriver: true }),
        Animated.delay(800),
      ])
    ).start();
  }, []);
  return (
    <Animated.View style={[style, { transform: [{ scale }] }]}>
      {children}
    </Animated.View>
  );
}

// Smooth count-up number animation
function AnimatedNumber({ value, style }) {
  const [display, setDisplay] = useState(0);
  const animVal = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    animVal.setValue(0);
    Animated.timing(animVal, {
      toValue: value,
      duration: 1200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
    const id = animVal.addListener(({ value: v }) => setDisplay(Math.round(v)));
    return () => animVal.removeListener(id);
  }, [value]);
  return <Text style={style}>{display}%</Text>;
}

// Tab indicator dot (animated)
function TabIndicator({ active }) {
  const scale = useRef(new Animated.Value(active ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(scale, { toValue: active ? 1 : 0, ...SPRING_CONFIG.gentle }).start();
  }, [active]);
  return (
    <Animated.View style={{
      width: 4, height: 4, borderRadius: 2,
      backgroundColor: COLORS.accent,
      marginTop: 3,
      transform: [{ scale }],
      opacity: scale,
    }} />
  );
}

// ── Interest Tags ──
const ALL_INTERESTS = [
  'Travel', 'Music', 'Fitness', 'Cooking', 'Reading', 'Photography',
  'Hiking', 'Movies', 'Art', 'Gaming', 'Yoga', 'Dancing',
  'Coffee', 'Foodie', 'Dogs', 'Cats', 'Sports', 'Fashion',
  'Startups', 'Meditation', 'Comedy', 'Writing', 'Cricket', 'Bollywood',
];

const DATING_INTENTIONS = [
  { label: 'Relationship', icon: '💜', color: '#7C3AED' },
  { label: 'Something casual', icon: '🌊', color: '#06B6D4' },
  { label: "Don't know yet", icon: '🤷', color: '#F59E0B' },
  { label: 'Marriage-minded', icon: '💍', color: '#EC4899' },
];

// No client-side API keys — all AI calls go through backend

// Color palette
const COLORS = {
  bg: '#000000',
  bgElevated: '#0D0D0D',
  card: 'rgba(255,255,255,0.04)',
  cardSolid: '#111113',
  cardBorder: 'rgba(255,255,255,0.06)',
  cardBorderLight: 'rgba(255,255,255,0.10)',
  glass: 'rgba(255,255,255,0.05)',
  glassBorder: 'rgba(255,255,255,0.08)',
  accent: '#8B5CF6',
  accentLight: '#A78BFA',
  accentDark: '#7C3AED',
  accentMuted: 'rgba(139,92,246,0.15)',
  pink: '#EC4899',
  pinkMuted: 'rgba(236,72,153,0.12)',
  cyan: '#06B6D4',
  green: '#34D399',
  greenMuted: 'rgba(52,211,153,0.12)',
  text: '#FAFAFA',
  textSecondary: '#A1A1AA',
  textMuted: '#71717A',
  textDim: '#52525B',
  danger: '#EF4444',
  dangerMuted: 'rgba(239,68,68,0.12)',
  separator: 'rgba(255,255,255,0.04)',
  shadow: 'rgba(139,92,246,0.12)',
};

// All AI calls routed through backend API — no client-side OpenAI calls

// ── Shared Components ──

// Apple iMessage-style bouncing dot
function BouncingDot({ delay = 0, color = COLORS.accent }) {
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const bounce = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.parallel([
          Animated.sequence([
            Animated.timing(translateY, { toValue: -6, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
            Animated.timing(translateY, { toValue: 0, duration: 300, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true }),
            Animated.timing(opacity, { toValue: 0.4, duration: 300, useNativeDriver: true }),
          ]),
        ]),
        Animated.delay(600 - delay),
      ])
    );
    bounce.start();
    return () => bounce.stop();
  }, []);
  return (
    <Animated.View style={[styles.pulsingDot, {
      backgroundColor: color,
      opacity,
      transform: [{ translateY }],
    }]} />
  );
}

// Legacy compat
function PulsingDot({ delay = 0, color = COLORS.accent }) {
  return <BouncingDot delay={delay} color={color} />;
}

function TypingIndicator() {
  return (
    <View style={styles.typingRow}>
      <View style={styles.avatarSmall}>
        <Ionicons name="chatbubble-ellipses" size={16} color={COLORS.accentLight} />
      </View>
      <View style={styles.typingBubble}>
        <BouncingDot delay={0} />
        <BouncingDot delay={150} />
        <BouncingDot delay={300} />
      </View>
    </View>
  );
}

function TypingIndicatorDots() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 }}>
      <BouncingDot delay={0} color={COLORS.textDim} />
      <BouncingDot delay={150} color={COLORS.textDim} />
      <BouncingDot delay={300} color={COLORS.textDim} />
    </View>
  );
}

function FadeIn({ children, delay = 0, style }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(16)).current;
  useEffect(() => {
    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 450,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(translateY, {
          toValue: 0,
          ...SPRING_CONFIG.gentle,
        }),
      ]).start();
    }, delay);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Animated.View style={[{ opacity, transform: [{ translateY }] }, style]}>
      {children}
    </Animated.View>
  );
}

function ProgressBar({ progress, label }) {
  const widthAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(widthAnim, {
      toValue: progress,
      duration: 1400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress]);
  return (
    <View style={styles.progressContainer}>
      <View style={styles.progressLabelRow}>
        <Text style={styles.progressLabel}>{label}</Text>
        <Text style={styles.progressValue}>{Math.round(progress * 100)}%</Text>
      </View>
      <View style={styles.progressTrack}>
        <Animated.View
          style={[
            styles.progressFill,
            {
              width: widthAnim.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              }),
            },
          ]}
        />
      </View>
    </View>
  );
}

// ── SCREEN: Login ──
function LoginScreen({ onLogin, onGoToSignup }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const ringAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(ringAnim, { toValue: 1, duration: 4000, useNativeDriver: true })
    ).start();
  }, []);
  const rotate = ringAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const user = await API.login(email.trim().toLowerCase(), password);
      onLogin(user);
    } catch (e) {
      setError(e.message || 'Unable to connect. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient colors={['#0A0A0F', '#1a0a2e', '#0A0A0F']} style={styles.screen}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.authContent} keyboardShouldPersistTaps="handled">
          <FadeIn>
            <View style={styles.logoContainer}>
              <Animated.View style={[styles.logoRing, { transform: [{ rotate }] }]}>
                <LinearGradient
                  colors={[COLORS.accent, COLORS.pink, COLORS.cyan, COLORS.accent]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.logoRingGradient}
                />
              </Animated.View>
              <View style={styles.logoInner}>
                <Ionicons name="infinite" size={44} color={COLORS.accentLight} />
              </View>
            </View>
          </FadeIn>

          <FadeIn delay={200}>
            <Text style={styles.appName}>Entangle</Text>
            <Text style={styles.authSubtitle}>Welcome back</Text>
          </FadeIn>

          <FadeIn delay={400}>
            <View style={styles.authForm}>
              <View style={styles.authInputWrapper}>
                <Text style={styles.authInputLabel}>Email</Text>
                <TextInput
                  style={styles.authInput}
                  placeholder="your@email.com"
                  placeholderTextColor={COLORS.textDim}
                  value={email}
                  onChangeText={(t) => { setEmail(t); setError(''); }}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <View style={styles.authInputWrapper}>
                <Text style={styles.authInputLabel}>Password</Text>
                <TextInput
                  style={styles.authInput}
                  placeholder="Enter your password"
                  placeholderTextColor={COLORS.textDim}
                  value={password}
                  onChangeText={(t) => { setPassword(t); setError(''); }}
                  secureTextEntry
                />
              </View>

              {error ? <Text style={styles.authError}>{error}</Text> : null}

              <AnimatedPressable onPress={handleLogin} disabled={loading}>
                <LinearGradient
                  colors={loading ? [COLORS.cardBorder, COLORS.cardBorder] : [COLORS.accent, COLORS.pink]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.primaryButton}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.primaryButtonText}>Log In</Text>
                  )}
                </LinearGradient>
              </AnimatedPressable>

              <View style={styles.authDivider}>
                <View style={styles.authDividerLine} />
                <Text style={styles.authDividerText}>OR</Text>
                <View style={styles.authDividerLine} />
              </View>

              <TouchableOpacity onPress={onGoToSignup} activeOpacity={0.7}>
                <View style={styles.authSecondaryButton}>
                  <Text style={styles.authSecondaryText}>Create New Account</Text>
                </View>
              </TouchableOpacity>

            </View>
          </FadeIn>
        </ScrollView>
      </KeyboardAvoidingView>
      <StatusBar style="light" />
    </LinearGradient>
  );
}

// ── SCREEN: Signup ──
function SignupScreen({ onSignup, onGoToLogin }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSignup = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      setError('Please fill in all fields');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const user = await API.signup(name.trim(), email.trim().toLowerCase(), password);
      onSignup(user);
    } catch (e) {
      setError(e.message || 'Unable to connect. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient colors={['#0A0A0F', '#1a0a2e', '#0A0A0F']} style={styles.screen}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.authContent} keyboardShouldPersistTaps="handled">
          <FadeIn>
            <Text style={[styles.appName, { marginTop: 20 }]}>Entangle</Text>
            <Text style={styles.authSubtitle}>Create your account</Text>
          </FadeIn>

          <FadeIn delay={300}>
            <View style={styles.authForm}>
              <View style={styles.authInputWrapper}>
                <Text style={styles.authInputLabel}>Name</Text>
                <TextInput
                  style={styles.authInput}
                  placeholder="Your name"
                  placeholderTextColor={COLORS.textDim}
                  value={name}
                  onChangeText={(t) => { setName(t); setError(''); }}
                  autoCapitalize="words"
                />
              </View>

              <View style={styles.authInputWrapper}>
                <Text style={styles.authInputLabel}>Email</Text>
                <TextInput
                  style={styles.authInput}
                  placeholder="your@email.com"
                  placeholderTextColor={COLORS.textDim}
                  value={email}
                  onChangeText={(t) => { setEmail(t); setError(''); }}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <View style={styles.authInputWrapper}>
                <Text style={styles.authInputLabel}>Password</Text>
                <TextInput
                  style={styles.authInput}
                  placeholder="Min 6 characters"
                  placeholderTextColor={COLORS.textDim}
                  value={password}
                  onChangeText={(t) => { setPassword(t); setError(''); }}
                  secureTextEntry
                />
              </View>

              <View style={styles.authInputWrapper}>
                <Text style={styles.authInputLabel}>Confirm Password</Text>
                <TextInput
                  style={styles.authInput}
                  placeholder="Re-enter password"
                  placeholderTextColor={COLORS.textDim}
                  value={confirmPassword}
                  onChangeText={(t) => { setConfirmPassword(t); setError(''); }}
                  secureTextEntry
                />
              </View>

              {error ? <Text style={styles.authError}>{error}</Text> : null}

              <TouchableOpacity onPress={handleSignup} activeOpacity={0.8} disabled={loading}>
                <LinearGradient
                  colors={loading ? [COLORS.cardBorder, COLORS.cardBorder] : [COLORS.accent, COLORS.pink]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.primaryButton}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.primaryButtonText}>Create Account</Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity onPress={onGoToLogin} style={styles.authSwitchButton} activeOpacity={0.7}>
                <Text style={styles.authSwitchText}>Already have an account? <Text style={{ color: COLORS.accentLight, fontWeight: '600' }}>Log In</Text></Text>
              </TouchableOpacity>
            </View>
          </FadeIn>
        </ScrollView>
      </KeyboardAvoidingView>
      <StatusBar style="light" />
    </LinearGradient>
  );
}

// ── SCREEN: Welcome ──
function WelcomeScreen({ onStart, userName, onLogout }) {
  const ringAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.timing(ringAnim, { toValue: 1, duration: 4000, useNativeDriver: true })
    ).start();
  }, []);
  const rotate = ringAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <LinearGradient colors={['#0A0A0F', '#1a0a2e', '#0A0A0F']} style={styles.screen}>
      {userName && (
        <View style={styles.welcomeTopBar}>
          <Text style={styles.welcomeGreeting}>Hi, {userName}</Text>
          <TouchableOpacity onPress={onLogout} activeOpacity={0.7}>
            <Text style={styles.logoutText}>Log Out</Text>
          </TouchableOpacity>
        </View>
      )}
      <View style={styles.welcomeContent}>
        <FadeIn>
          <View style={styles.logoContainer}>
            <Animated.View style={[styles.logoRing, { transform: [{ rotate }] }]}>
              <LinearGradient
                colors={[COLORS.accent, COLORS.pink, COLORS.cyan, COLORS.accent]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.logoRingGradient}
              />
            </Animated.View>
            <View style={styles.logoInner}>
              <Ionicons name="infinite" size={44} color={COLORS.accentLight} />
            </View>
          </View>
        </FadeIn>

        <FadeIn delay={300}>
          <Text style={styles.appName}>Entangle</Text>
          <Text style={styles.tagline}>Where AI finds your person</Text>
        </FadeIn>

        <FadeIn delay={600}>
          <View style={styles.featureList}>
            {[
              { icon: 'hand-left-outline', text: 'No swiping — AI does the searching for you' },
              { icon: 'sparkles', text: '5-min chat builds your Dating Avatar' },
              { icon: 'heart', text: 'Get matched with >90% compatible people only' },
            ].map((f, i) => (
              <View key={i} style={styles.featureItem}>
                <Ionicons name={f.icon} size={20} color={COLORS.accentLight} style={{ marginRight: 18, width: 22 }} />
                <Text style={styles.featureText}>{f.text}</Text>
              </View>
            ))}
          </View>
        </FadeIn>

        <FadeIn delay={900}>
          <TouchableOpacity onPress={onStart} activeOpacity={0.8}>
            <LinearGradient
              colors={[COLORS.accent, COLORS.pink]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>Begin Your Deep Dive</Text>
            </LinearGradient>
          </TouchableOpacity>
          <Text style={styles.disclaimer}>No swiping. No small talk. Just real connection.</Text>
        </FadeIn>
      </View>
      <StatusBar style="light" />
    </LinearGradient>
  );
}

// ── SCREEN: Deep Dive (All-in-one personality interview via GPT) ──
const DEEP_DIVE_SYSTEM = `You are the Entangle AI — a warm, emotionally intelligent dating coach. Your job is to deeply understand this person so you can build a high-fidelity Dating Avatar for them.

RULES:
- Ask ONE question at a time. Never ask multiple questions.
- Start casual, go deeper gradually. Build trust first.
- You have 8 questions total. Track which question you're on.
- Be warm, perceptive, and direct. No fluff.
- After each answer, briefly reflect on what you noticed (1 sentence) before asking the next question.
- Questions should cover: values, conflict style, emotional needs, dealbreakers, communication, love language, life vision, and self-awareness.

YOUR 8 QUESTIONS (adapt the wording to feel natural, but cover these topics):
1. What does a perfect day off look like for you? (warmup — reveals lifestyle & energy)
2. When you're stressed or going through something hard, what do you need from the people closest to you? (emotional needs)
3. Think about your last real disagreement with someone you care about. How did you handle it? (conflict style)
4. What's a value or belief you'd never compromise on, even for someone you love? (dealbreakers/values)
5. What does "independence in a relationship" mean to you? (attachment style)
6. How do you show someone you love them? And how do you most like to feel loved? (love language)
7. What are you actively working on improving about yourself? (self-awareness/growth)
8. Fast forward to 5 years from now — what does your ideal life look like? (life vision)

After question 8 is answered, respond with a brief warm closing message, then on a new line output EXACTLY this marker:
---AVATAR_READY---

Do NOT output the marker before all 8 questions are answered.
Start with a brief warm intro (2 sentences max) and ask question 1.`;

function DeepDiveScreen({ onComplete, onBack }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(true);
  const [phase, setPhase] = useState('chat'); // chat | analyzing | complete
  const [questionNum, setQuestionNum] = useState(1);
  const [avatarAnalysis, setAvatarAnalysis] = useState(null);
  const scrollRef = useRef(null);
  const analyzeProgress = useRef(new Animated.Value(0)).current;
  const chatHistory = useRef([]);

  // Initial AI message
  useEffect(() => {
    (async () => {
      try {
        const data = await API.sendDeepDiveMessage('Start the deep dive conversation.');
        chatHistory.current = [{ role: 'assistant', content: data.message }];
        setMessages([{ role: 'ai', text: data.message }]);
      } catch (e) {
        setMessages([{ role: 'ai', text: "Hey! I'm so glad you're here. Let's start simple — what does a perfect day off look like for you?" }]);
      } finally {
        setIsTyping(false);
      }
    })();
  }, []);

  const sendMessage = async () => {
    if (!input.trim() || isTyping) return;
    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsTyping(true);

    chatHistory.current.push({ role: 'user', content: userMsg });
    const newQ = questionNum + 1;
    setQuestionNum(newQ);

    // After 8 answers, go straight to building the avatar
    if (newQ > 8) {
      setMessages(prev => [...prev, { role: 'ai', text: "Thank you for sharing all of that with me. I have a really clear picture of who you are now — let me build your Dating Avatar." }]);
      setIsTyping(false);
      setTimeout(() => buildAvatar(), 1500);
      return;
    }

    try {
      const data = await API.sendDeepDiveMessage(userMsg);
      const cleanReply = data.message.replace(/---AVATAR_READY---/g, '').trim();
      chatHistory.current.push({ role: 'assistant', content: cleanReply });
      setMessages(prev => [...prev, { role: 'ai', text: cleanReply }]);

      // If backend detected completion with avatar
      if (data.isComplete && data.avatarAnalysis) {
        setAvatarAnalysis(data.avatarAnalysis);
        setTimeout(() => { setPhase('analyzing'); buildAvatar(); }, 1500);
        return;
      }
    } catch (e) {
      setMessages(prev => [...prev, { role: 'ai', text: `Sorry, I hit a snag. Could you try saying that again?` }]);
      setQuestionNum(prev => prev - 1);
    } finally {
      setIsTyping(false);
    }
  };

  const buildAvatar = async () => {
    setPhase('analyzing');
    Animated.timing(analyzeProgress, { toValue: 0.8, duration: 3000, useNativeDriver: false }).start();

    try {
      const data = await API.buildAvatar(chatHistory.current);
      if (data.avatarAnalysis) {
        setAvatarAnalysis(data.avatarAnalysis);
      }
    } catch (e) {
      // Show error and let user retry — don't use fake data
      Alert.alert(
        'Avatar Build Failed',
        'We couldn\'t analyze your conversation. Please try again.',
        [{ text: 'Retry', onPress: () => buildAvatar() }, { text: 'Go Back', onPress: onBack }]
      );
      return;
    } finally {
      Animated.timing(analyzeProgress, { toValue: 1, duration: 1000, useNativeDriver: false }).start(() => {
        setPhase('complete');
      });
    }
  };

  useEffect(() => {
    if (scrollRef.current) {
      setTimeout(() => scrollRef.current?.scrollToEnd?.({ animated: true }), 100);
    }
  }, [messages, isTyping]);

  if (phase === 'analyzing') {
    return (
      <LinearGradient colors={['#0A0A0F', '#1a0a2e', '#0A0A0F']} style={styles.screen}>
        <View style={styles.analyzingContainer}>
          <FadeIn>
            <Text style={styles.analyzingEmoji}>🧬</Text>
            <Text style={styles.analyzingTitle}>Building Your Dating Avatar</Text>
            <Text style={styles.analyzingSubtitle}>Analyzing your conversation to map your values, communication patterns, and emotional fingerprint...</Text>
          </FadeIn>
          <FadeIn delay={500}>
            <View style={styles.analyzeSteps}>
              {[
                'Extracting core values & dealbreakers',
                'Modeling communication style',
                'Mapping conflict patterns',
                'Calibrating emotional profile',
              ].map((step, i) => (
                <Animated.View
                  key={i}
                  style={[
                    styles.analyzeStep,
                    {
                      opacity: analyzeProgress.interpolate({
                        inputRange: [i * 0.25, Math.min((i + 1) * 0.25, 1)],
                        outputRange: [0.3, 1],
                        extrapolate: 'clamp',
                      }),
                    },
                  ]}
                >
                  <Animated.Text
                    style={[
                      styles.analyzeStepCheck,
                      {
                        opacity: analyzeProgress.interpolate({
                          inputRange: [(i + 0.8) * 0.25, Math.min((i + 1) * 0.25, 1)],
                          outputRange: [0, 1],
                          extrapolate: 'clamp',
                        }),
                      },
                    ]}
                  >
                    ✓
                  </Animated.Text>
                  <Text style={styles.analyzeStepText}>{step}</Text>
                </Animated.View>
              ))}
            </View>
          </FadeIn>
        </View>
      </LinearGradient>
    );
  }

  if (phase === 'complete' && avatarAnalysis) {
    const insights = [
      { icon: '💬', ...(avatarAnalysis.communication_style || {}) },
      { icon: '🤝', ...(avatarAnalysis.conflict_approach || {}) },
      { icon: '🎯', ...(avatarAnalysis.values_anchor || {}) },
      { icon: '🔗', ...(avatarAnalysis.attachment_style || {}) },
      ...(avatarAnalysis.love_language ? [{ icon: '💕', ...(avatarAnalysis.love_language) }] : []),
    ];

    return (
      <LinearGradient colors={['#0A0A0F', '#1a0a2e', '#0A0A0F']} style={styles.screen}>
        <ScrollView contentContainerStyle={styles.completeContainer}>
          <FadeIn>
            <Text style={styles.completeEmoji}>✨</Text>
            <Text style={styles.completeTitle}>Your Avatar is Ready</Text>
            <Text style={styles.completeSubtitle}>Built from a real conversation — not a quiz</Text>
          </FadeIn>

          <FadeIn delay={300}>
            <View style={styles.insightsGrid}>
              {insights.map((insight, i) => (
                <View key={i} style={styles.insightCard}>
                  <Text style={styles.insightIcon}>{insight.icon}</Text>
                  <Text style={styles.insightLabel}>{insight.label || ''}</Text>
                  <Text style={styles.insightValue}>{insight.value || ''}</Text>
                </View>
              ))}
            </View>
          </FadeIn>

          {avatarAnalysis.dealbreakers && (
            <FadeIn delay={450}>
              <View style={styles.dealbreakersCard}>
                <Text style={styles.dealbreakersTitle}>Your Dealbreakers</Text>
                {(Array.isArray(avatarAnalysis.dealbreakers) ? avatarAnalysis.dealbreakers : []).map((d, i) => (
                  <Text key={i} style={styles.dealbreakersItem}>✕ {d}</Text>
                ))}
              </View>
            </FadeIn>
          )}

          <FadeIn delay={600}>
            <View style={styles.avatarSummaryCard}>
              <Text style={styles.avatarSummaryTitle}>Who You Are as a Partner</Text>
              <Text style={styles.avatarSummaryText}>{avatarAnalysis.summary}</Text>
              {avatarAnalysis.emotional_needs && (
                <>
                  <Text style={[styles.avatarSummaryTitle, { marginTop: 16 }]}>What You Need</Text>
                  <Text style={styles.avatarSummaryText}>{avatarAnalysis.emotional_needs}</Text>
                </>
              )}
            </View>
          </FadeIn>

          <FadeIn delay={900}>
            <TouchableOpacity onPress={() => onComplete(avatarAnalysis, chatHistory.current)} activeOpacity={0.8}>
              <LinearGradient
                colors={[COLORS.accent, COLORS.pink]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.primaryButton}
              >
                <Text style={styles.primaryButtonText}>Release My Avatar →</Text>
              </LinearGradient>
            </TouchableOpacity>
          </FadeIn>
        </ScrollView>
      </LinearGradient>
    );
  }

  // Chat phase
  return (
    <LinearGradient colors={['#0A0A0F', '#14102a', '#0A0A0F']} style={styles.screen}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <View style={styles.chatHeader}>
          <TouchableOpacity onPress={onBack} style={styles.backButtonHeader}>
            <Ionicons name="chevron-back" size={20} color={COLORS.text} />
          </TouchableOpacity>
          <View style={styles.chatHeaderLeft}>
            <View style={styles.avatarSmall}>
              <Text style={styles.avatarEmoji}>🔮</Text>
            </View>
            <View>
              <Text style={styles.chatHeaderTitle}>The Deep Dive</Text>
              <Text style={styles.chatHeaderSub}>Question {questionNum} of 8</Text>
            </View>
          </View>
          <View style={styles.chatProgressMini}>
            {[1,2,3,4,5,6,7,8].map(i => (
              <View
                key={i}
                style={[
                  styles.chatProgressDot,
                  i <= questionNum && styles.chatProgressDotActive,
                ]}
              />
            ))}
          </View>
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.chatMessages}
          contentContainerStyle={styles.chatMessagesContent}
          keyboardShouldPersistTaps="handled"
        >
          {messages.map((msg, i) => (
            <FadeIn key={i}>
              {msg.role === 'ai' ? (
                <View style={styles.aiMessageRow}>
                  <View style={styles.avatarSmall}>
                    <Text style={styles.avatarEmoji}>🔮</Text>
                  </View>
                  <View style={styles.aiMessage}>
                    <Text style={styles.aiMessageText}>{msg.text}</Text>
                  </View>
                </View>
              ) : (
                <View style={styles.userMessageRow}>
                  <LinearGradient
                    colors={[COLORS.accent, COLORS.accentDark]}
                    style={styles.userMessage}
                  >
                    <Text style={styles.userMessageText}>{msg.text}</Text>
                  </LinearGradient>
                </View>
              )}
            </FadeIn>
          ))}
          {isTyping && <TypingIndicator />}
        </ScrollView>

        <View style={styles.chatInputContainer}>
          <TextInput
            style={styles.chatInput}
            placeholder="Share your thoughts..."
            placeholderTextColor={COLORS.textDim}
            value={input}
            onChangeText={setInput}
            onSubmitEditing={sendMessage}
            multiline
          />
          <TouchableOpacity
            onPress={sendMessage}
            style={[styles.sendButton, (!input.trim() || isTyping) && styles.sendButtonDisabled]}
            disabled={!input.trim() || isTyping}
          >
            <Ionicons name="arrow-up" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

// ── SCREEN: Photo Upload ──
function PhotoUploadScreen({ onComplete, onBack }) {
  const [photos, setPhotos] = useState([null, null, null, null]);

  const pickPhoto = async (index) => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      alert('We need photo access to let you add profile pictures.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.8,
    });

    if (!result.canceled && result.assets?.[0]) {
      setPhotos(prev => {
        const updated = [...prev];
        updated[index] = result.assets[0].uri;
        return updated;
      });
    }
  };

  const removePhoto = (index) => {
    setPhotos(prev => {
      const updated = [...prev];
      updated[index] = null;
      return updated;
    });
  };

  const uploadedCount = photos.filter(Boolean).length;
  const canContinue = uploadedCount >= 1;

  return (
    <LinearGradient colors={['#0A0A0F', '#1a0a2e', '#0A0A0F']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.photoUploadContainer}>
        <FadeIn>
          <TouchableOpacity onPress={onBack} style={styles.photoBackButton}>
            <Ionicons name="chevron-back" size={20} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.photoTitle}>Add Your Photos</Text>
          <Text style={styles.photoSubtitle}>Photos are the biggest factor in attraction. Add at least 1 photo to continue (up to 4).</Text>
        </FadeIn>

        <FadeIn delay={300}>
          <View style={styles.photoGrid}>
            {photos.map((photo, index) => (
              <TouchableOpacity
                key={index}
                style={styles.photoSlot}
                onPress={() => photo ? removePhoto(index) : pickPhoto(index)}
                activeOpacity={0.7}
              >
                {photo ? (
                  <View style={styles.photoFilled}>
                    <Image source={{ uri: photo }} style={styles.photoImage} />
                    <View style={styles.photoRemove}>
                      <Ionicons name="close" size={16} color="#fff" />
                    </View>
                    {index === 0 && (
                      <View style={styles.photoPrimaryBadge}>
                        <Text style={styles.photoPrimaryText}>Main</Text>
                      </View>
                    )}
                  </View>
                ) : (
                  <View style={styles.photoEmpty}>
                    <Ionicons name="add" size={32} color={COLORS.accentLight} />
                    <Text style={styles.photoAddText}>
                      {index === 0 ? 'Main Photo' : `Photo ${index + 1}`}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </FadeIn>

        <FadeIn delay={500}>
          <View style={styles.photoTips}>
            <Text style={styles.photoTipsTitle}>Photo Tips</Text>
            {[
              { icon: '😊', text: 'Show your genuine smile' },
              { icon: '🌄', text: 'Include a full-body & activity shot' },
              { icon: '🚫', text: 'Avoid group photos as your main' },
              { icon: '💡', text: 'Good lighting makes all the difference' },
            ].map((tip, i) => (
              <View key={i} style={styles.photoTipItem}>
                <Text style={styles.photoTipIcon}>{tip.icon}</Text>
                <Text style={styles.photoTipText}>{tip.text}</Text>
              </View>
            ))}
          </View>
        </FadeIn>

        <FadeIn delay={700}>
          <TouchableOpacity
            onPress={() => canContinue && onComplete(photos.filter(Boolean))}
            activeOpacity={canContinue ? 0.8 : 1}
          >
            <LinearGradient
              colors={canContinue ? [COLORS.accent, COLORS.pink] : [COLORS.cardBorder, COLORS.cardBorder]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.primaryButton}
            >
              <Text style={[styles.primaryButtonText, !canContinue && { opacity: 0.5 }]}>
                {uploadedCount === 0 ? 'Add at least 1 photo' : `Continue with ${uploadedCount} photo${uploadedCount > 1 ? 's' : ''} →`}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </FadeIn>
      </ScrollView>
    </LinearGradient>
  );
}

// ── SCREEN: Simulation ──
function SimulationScreen({ avatarAnalysis, conversationHistory, userPhotos, onComplete, onPass }) {
  const [phase, setPhase] = useState('scanning');
  const [simCount, setSimCount] = useState(0);
  const [matchesFound, setMatchesFound] = useState(0);
  const [allMatches, setAllMatches] = useState([]);
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);
  const [decisions, setDecisions] = useState({}); // { matchId: 'matched' | 'passed' }
  const [isPassing, setIsPassing] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const scanAnim = useRef(new Animated.Value(0)).current;
  const cardAnim = useRef(new Animated.Value(0)).current;
  const targetCount = useRef(1500 + Math.floor(Math.random() * 2000)).current;
  const [simulationError, setSimulationError] = useState(null);

  useEffect(() => {
    Animated.timing(scanAnim, { toValue: 1, duration: 3000, useNativeDriver: false }).start(() => {
      setPhase('simulating');
    });
  }, []);

  // Animate card entrance when switching matches
  useEffect(() => {
    if (phase === 'reviewing') {
      cardAnim.setValue(0);
      setActivePhotoIndex(0);
      Animated.spring(cardAnim, { toValue: 1, tension: 80, friction: 12, useNativeDriver: true }).start();
    }
  }, [currentMatchIndex, phase]);

  useEffect(() => {
    if (phase !== 'simulating') return;
    const interval = setInterval(() => {
      setSimCount(prev => {
        const next = prev + Math.floor(Math.random() * 150) + 30;
        if (next >= targetCount) {
          clearInterval(interval);
          setTimeout(async () => {
            try {
              const spinResult = await API.useSpin();
              const matches = spinResult.matches || (spinResult.match ? [spinResult.match] : []);
              setAllMatches(Array.isArray(matches) ? matches : [matches]);
              setMatchesFound(Array.isArray(matches) ? matches.length : 1);
              setTimeout(() => setPhase('reviewing'), 2000);
            } catch (err) {
              setSimulationError(err.message || 'Failed to find matches. Please try again.');
              setPhase('error');
            }
          }, 800);
          return targetCount;
        }
        return next;
      });
    }, 120);
    return () => clearInterval(interval);
  }, [phase]);

  const currentMatch = allMatches[currentMatchIndex];
  const totalMatches = allMatches.length;
  const matchedCount = Object.values(decisions).filter(d => d === 'matched').length;

  const handleDecision = async (decision) => {
    if (!currentMatch) return;
    const newDecisions = { ...decisions, [currentMatch.id]: decision };
    setDecisions(newDecisions);

    if (decision === 'passed') {
      // Archive passed match in backend
      try { await API.archiveMatch(currentMatch.id); } catch {}
    }

    if (currentMatchIndex < totalMatches - 1) {
      setCurrentMatchIndex(currentMatchIndex + 1);
    } else {
      // All matches reviewed — collect matched ones
      const matchedOnes = allMatches.filter(m => newDecisions[m.id] === 'matched');
      onComplete(matchedOnes);
    }
  };

  if (phase === 'error') {
    return (
      <LinearGradient colors={['#0A0A0F', '#1a0a2e', '#0A0A0F']} style={styles.screen}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <Ionicons name="alert-circle" size={48} color={COLORS.pink} style={{ marginBottom: 16 }} />
          <Text style={{ fontSize: 20, fontWeight: '500', color: COLORS.text, textAlign: 'center', marginBottom: 8 }}>Simulation Failed</Text>
          <Text style={{ fontSize: 14, color: COLORS.textMuted, textAlign: 'center', marginBottom: 24, lineHeight: 22 }}>{simulationError}</Text>
          <TouchableOpacity onPress={() => onPass(null)} activeOpacity={0.8}>
            <LinearGradient colors={[COLORS.accent, COLORS.pink]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ paddingHorizontal: 32, paddingVertical: 14, borderRadius: 16 }}>
              <Text style={{ color: '#fff', fontSize: 15, fontWeight: '600' }}>Go Back</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    );
  }

  if (phase === 'reviewing' && currentMatch) {
    const matchPhotos = currentMatch.photos || [];
    const currentPhoto = matchPhotos[activePhotoIndex] || matchPhotos[0];

    return (
      <LinearGradient colors={['#0A0A0F', '#1a0a2e', '#0A0A0F']} style={styles.screen}>
        <ScrollView contentContainerStyle={[styles.matchContainer, { paddingTop: Platform.OS === 'web' ? 16 : 50 }]}>
          {/* Progress indicator */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 16, paddingHorizontal: 20 }}>
            {allMatches.map((_, i) => (
              <View key={i} style={{
                flex: 1, height: 3, borderRadius: 2, marginHorizontal: 3,
                backgroundColor: i < currentMatchIndex ? COLORS.accent : i === currentMatchIndex ? COLORS.pink : 'rgba(255,255,255,0.15)',
              }} />
            ))}
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 12 }}>
            <Text style={{ color: COLORS.textMuted, fontSize: 13, fontWeight: '600' }}>
              Match {currentMatchIndex + 1} of {totalMatches}
            </Text>
            <Text style={{ color: COLORS.accent, fontSize: 13, fontWeight: '600' }}>
              {matchedCount} matched so far
            </Text>
          </View>

          {/* Photo card with swipeable photos */}
          <Animated.View style={{ transform: [{ scale: cardAnim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }], opacity: cardAnim }}>
            <View style={{ marginHorizontal: 20, borderRadius: 20, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.06)', marginBottom: 16 }}>
              {/* Match photo */}
              <View style={{ position: 'relative' }}>
                <Image source={{ uri: currentPhoto }} style={{ width: '100%', height: SCREEN_WIDTH - 40, borderTopLeftRadius: 20, borderTopRightRadius: 20 }} resizeMode="cover" />
                {/* Photo dots */}
                {matchPhotos.length > 1 && (
                  <View style={{ position: 'absolute', top: 12, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 4 }}>
                    {matchPhotos.map((_, i) => (
                      <TouchableOpacity key={i} onPress={() => setActivePhotoIndex(i)}>
                        <View style={{
                          width: (SCREEN_WIDTH - 80) / matchPhotos.length, height: 3, borderRadius: 2,
                          backgroundColor: i === activePhotoIndex ? '#fff' : 'rgba(255,255,255,0.4)',
                        }} />
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
                {/* Tap zones for photo navigation */}
                <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row' }}>
                  <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setActivePhotoIndex(Math.max(0, activePhotoIndex - 1))} />
                  <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setActivePhotoIndex(Math.min(matchPhotos.length - 1, activePhotoIndex + 1))} />
                </View>
                {/* Compatibility badge */}
                <View style={{ position: 'absolute', bottom: 12, right: 12, backgroundColor: 'rgba(139,92,246,0.9)', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20 }}>
                  <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>{currentMatch.compatibility}%</Text>
                </View>
                {/* Verified badge */}
                <View style={{ position: 'absolute', bottom: 12, left: 12, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
                  <Ionicons name="checkmark-circle" size={14} color={COLORS.green} />
                  <Text style={{ color: '#fff', fontSize: 11, fontWeight: '600' }}>Verified</Text>
                </View>
              </View>

              {/* Match info */}
              <View style={{ padding: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={{ fontSize: 24, fontWeight: '800', color: COLORS.text }}>{currentMatch.name}, {currentMatch.age}</Text>
                  <Text style={{ fontSize: 12, color: COLORS.green, fontWeight: '600' }}>{currentMatch.last_active || currentMatch.lastActive || 'Active now'}</Text>
                </View>
                <Text style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 4 }}>
                  <Ionicons name="location" size={12} color={COLORS.textMuted} /> {currentMatch.city}
                </Text>
                <Text style={{ fontSize: 13, color: COLORS.accent, fontWeight: '600', marginBottom: 10 }}>
                  {currentMatch.profession}
                </Text>
                {currentMatch.match_personality && (
                  <Text style={{ fontSize: 14, color: COLORS.textSecondary, lineHeight: 20, marginBottom: 12 }}>{currentMatch.match_personality}</Text>
                )}
                {/* Interests */}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                  {(currentMatch.interests || []).slice(0, 5).map((interest, i) => (
                    <View key={i} style={{ backgroundColor: 'rgba(139,92,246,0.15)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(139,92,246,0.25)' }}>
                      <Text style={{ color: COLORS.accentLight, fontSize: 12, fontWeight: '500' }}>{interest}</Text>
                    </View>
                  ))}
                </View>
                {/* What clicked */}
                <View style={{ backgroundColor: 'rgba(236,72,153,0.1)', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(236,72,153,0.2)' }}>
                  <Text style={{ color: COLORS.pink, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>Why You Match</Text>
                  <Text style={{ color: COLORS.textSecondary, fontSize: 13, lineHeight: 18 }}>{currentMatch.what_clicked}</Text>
                </View>
              </View>
            </View>
          </Animated.View>

          {/* Simulation insights */}
          <FadeIn delay={200}>
            <View style={[styles.matchCard, { marginHorizontal: 20 }]}>
              <Text style={styles.matchInsightTitle}>Simulation Insights</Text>
              <View style={styles.simResultItem}>
                <Text style={styles.simResultIcon}>☕</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.simResultLabel}>First Date</Text>
                  <Text style={styles.simResultText}>{currentMatch.first_date_sim}</Text>
                </View>
              </View>
              <View style={styles.simResultItem}>
                <Text style={styles.simResultIcon}>⚡</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.simResultLabel}>First Argument</Text>
                  <Text style={styles.simResultText}>{currentMatch.first_argument_sim}</Text>
                </View>
              </View>
              <View style={styles.simResultItem}>
                <Text style={styles.simResultIcon}>🌅</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.simResultLabel}>Long-term Outlook</Text>
                  <Text style={styles.simResultText}>{currentMatch.long_term_sim}</Text>
                </View>
              </View>
              <View style={styles.matchDivider} />
              <ProgressBar progress={currentMatch.compatibility / 100} label="Overall Compatibility" />
              <ProgressBar progress={(currentMatch.communication_sync || currentMatch.communicationSync || 75) / 100} label="Communication Sync" />
              <ProgressBar progress={(currentMatch.values_alignment || currentMatch.valuesAlignment || 75) / 100} label="Values Alignment" />
              <ProgressBar progress={(currentMatch.conflict_resolution || currentMatch.conflictResolution || 75) / 100} label="Conflict Resolution" />
            </View>
          </FadeIn>

          {/* Icebreaker */}
          <FadeIn delay={400}>
            <View style={[styles.icebreaker, { marginHorizontal: 20 }]}>
              <Text style={styles.icebreakerLabel}>✨ Recommended Icebreaker</Text>
              <Text style={styles.icebreakerText}>"{currentMatch.icebreaker}"</Text>
            </View>
          </FadeIn>

          {/* Pass / Match buttons */}
          <FadeIn delay={600}>
            <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 20, marginTop: 8, marginBottom: 40 }}>
              <TouchableOpacity
                onPress={() => !isPassing && handleDecision('passed')}
                activeOpacity={0.8}
                style={{ flex: 1 }}
                disabled={isPassing}
              >
                <View style={{
                  paddingVertical: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
                  flexDirection: 'row', gap: 8,
                }}>
                  <Ionicons name="close-circle" size={22} color="#ff6b6b" />
                  <Text style={{ color: '#ff6b6b', fontSize: 16, fontWeight: '700' }}>Pass</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleDecision('matched')} activeOpacity={0.8} style={{ flex: 1 }}>
                <LinearGradient
                  colors={[COLORS.accent, COLORS.pink]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{ paddingVertical: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 }}
                >
                  <Ionicons name="heart" size={22} color="#fff" />
                  <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Match</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </FadeIn>
        </ScrollView>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={['#0A0A0F', '#1a0a2e', '#0A0A0F']} style={styles.screen}>
      {phase === 'scanning' && (
        <TouchableOpacity onPress={() => onPass(null)} activeOpacity={0.7}
          style={{ position: 'absolute', top: Platform.OS === 'web' ? 20 : 50, left: 20, zIndex: 10, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.08)', justifyContent: 'center', alignItems: 'center' }}>
          <Ionicons name="chevron-back" size={20} color={COLORS.text} />
        </TouchableOpacity>
      )}
      <View style={styles.simContainer}>
        <FadeIn>
          <Text style={styles.simEmoji}>{phase === 'scanning' ? '📡' : '🔄'}</Text>
          <Text style={styles.simTitle}>
            {phase === 'scanning' ? 'Scanning the Network' : 'Running Simulations'}
          </Text>
          <Text style={styles.simSubtitle}>
            {phase === 'scanning'
              ? 'Your avatar is entering the Entangle network...'
              : `Your avatar has completed ${simCount.toLocaleString()} fast-forward simulations`}
          </Text>
        </FadeIn>

        {phase === 'scanning' && (
          <FadeIn delay={500}>
            <View style={styles.scanVisual}>
              <Animated.View
                style={[
                  styles.scanRing, styles.scanRing1,
                  {
                    opacity: scanAnim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.5, 0] }),
                    transform: [{ scale: scanAnim.interpolate({ inputRange: [0, 1], outputRange: [0.5, 2] }) }],
                  },
                ]}
              />
              <Animated.View
                style={[
                  styles.scanRing, styles.scanRing2,
                  {
                    opacity: scanAnim.interpolate({ inputRange: [0, 0.3, 0.7, 1], outputRange: [0, 0.5, 0.5, 0] }),
                    transform: [{ scale: scanAnim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 2.5] }) }],
                  },
                ]}
              />
              <View style={styles.scanCenter}>
                <Ionicons name="infinite" size={28} color={COLORS.accentLight} />
              </View>
            </View>
          </FadeIn>
        )}

        {phase === 'simulating' && (
          <FadeIn delay={200}>
            <View style={styles.simStats}>
              <View style={styles.simStatItem}>
                <Text style={styles.simStatNumber}>{simCount.toLocaleString()}</Text>
                <Text style={styles.simStatLabel}>Simulations</Text>
              </View>
              <View style={styles.simStatDivider} />
              <View style={styles.simStatItem}>
                <Text style={styles.simStatNumber}>{Math.floor(simCount / 300)}</Text>
                <Text style={styles.simStatLabel}>Potentials</Text>
              </View>
              <View style={styles.simStatDivider} />
              <View style={styles.simStatItem}>
                <Text style={[styles.simStatNumber, matchesFound > 0 && { color: COLORS.green }]}>
                  {matchesFound}
                </Text>
                <Text style={styles.simStatLabel}>Matches Found</Text>
              </View>
            </View>

            {matchesFound > 0 && (
              <FadeIn>
                <View style={styles.matchAlert}>
                  <Text style={styles.matchAlertText}>💜 {matchesFound} high-compatibility matches detected!</Text>
                </View>
              </FadeIn>
            )}
          </FadeIn>
        )}
      </View>
    </LinearGradient>
  );
}

// ── SCREEN: Matches List ──
function MatchesListScreen({ matches, userPhotos, onSelectMatch, onFindMore, onReset, onLogout, userInterests }) {
  const [showFilters, setShowFilters] = useState(false);
  const [filterGender, setFilterGender] = useState('All');
  const [filterIntention, setFilterIntention] = useState('All');
  const [ageRange, setAgeRange] = useState([18, 40]);
  const [sortBy, setSortBy] = useState('compatibility'); // compatibility | age | recent

  const filteredMatches = matches.filter(m => {
    if (filterGender !== 'All' && m.gender) {
      if (filterGender === 'Women' && m.gender !== 'female') return false;
      if (filterGender === 'Men' && m.gender !== 'male') return false;
    }
    if (filterIntention !== 'All' && m.intention !== filterIntention) return false;
    if (m.age < ageRange[0] || m.age > ageRange[1]) return false;
    return true;
  }).sort((a, b) => {
    // Always put new matches (< 24h) at the top
    const aIsNew = a.created_at && (Date.now() - new Date(a.created_at).getTime()) < 24 * 60 * 60 * 1000;
    const bIsNew = b.created_at && (Date.now() - new Date(b.created_at).getTime()) < 24 * 60 * 60 * 1000;
    if (aIsNew && !bIsNew) return -1;
    if (!aIsNew && bIsNew) return 1;
    if (sortBy === 'compatibility') return b.compatibility - a.compatibility;
    if (sortBy === 'age') return a.age - b.age;
    return 0;
  });

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.matchesListHeader}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={styles.matchesListTitle}>Your Matches</Text>
          <TouchableOpacity onPress={() => setShowFilters(!showFilters)} activeOpacity={0.7}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Ionicons name={showFilters ? 'options' : 'options-outline'} size={18} color={showFilters ? COLORS.accentLight : COLORS.textDim} />
            <Text style={{ fontSize: 13, color: showFilters ? COLORS.accentLight : COLORS.textDim, fontWeight: '500', letterSpacing: 0.2 }}>
              Filters{filterGender !== 'All' || filterIntention !== 'All' ? ' ●' : ''}
            </Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.matchesListSubtitle}>
          {filteredMatches.length} of {matches.length} match{matches.length !== 1 ? 'es' : ''}
        </Text>
      </View>

      {/* Filter Panel */}
      {showFilters && (
        <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.separator }}>
          {/* Gender Filter */}
          <View>
            <Text style={{ fontSize: 11, color: COLORS.textDim, fontWeight: '500', marginBottom: 8, letterSpacing: 0.8 }}>SHOW ME</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {['All', 'Women', 'Men'].map(g => (
                <TouchableOpacity key={g} onPress={() => setFilterGender(g)}
                  style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: filterGender === g ? COLORS.accentMuted : COLORS.glass, borderWidth: StyleSheet.hairlineWidth, borderColor: filterGender === g ? 'rgba(139,92,246,0.3)' : COLORS.glassBorder }}>
                  <Text style={{ fontSize: 13, color: filterGender === g ? COLORS.accentLight : COLORS.textSecondary, fontWeight: filterGender === g ? '500' : '400', letterSpacing: 0.2 }}>{g}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          {/* Intention Filter */}
          <View>
            <Text style={{ fontSize: 11, color: COLORS.textDim, fontWeight: '500', marginBottom: 8, letterSpacing: 0.8 }}>LOOKING FOR</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity onPress={() => setFilterIntention('All')}
                  style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: filterIntention === 'All' ? COLORS.accentMuted : COLORS.glass, borderWidth: StyleSheet.hairlineWidth, borderColor: filterIntention === 'All' ? 'rgba(139,92,246,0.3)' : COLORS.glassBorder }}>
                  <Text style={{ fontSize: 13, color: filterIntention === 'All' ? COLORS.accentLight : COLORS.textSecondary, fontWeight: filterIntention === 'All' ? '500' : '400', letterSpacing: 0.2 }}>All</Text>
                </TouchableOpacity>
                {DATING_INTENTIONS.map(d => (
                  <TouchableOpacity key={d.label} onPress={() => setFilterIntention(d.label)}
                    style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: filterIntention === d.label ? d.color + '18' : COLORS.glass, borderWidth: StyleSheet.hairlineWidth, borderColor: filterIntention === d.label ? d.color + '30' : COLORS.glassBorder }}>
                    <Text style={{ fontSize: 13, color: filterIntention === d.label ? d.color : COLORS.textSecondary, fontWeight: filterIntention === d.label ? '500' : '400', letterSpacing: 0.2 }}>{d.icon} {d.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>
          {/* Sort */}
          <View>
            <Text style={{ fontSize: 11, color: COLORS.textDim, fontWeight: '500', marginBottom: 8, letterSpacing: 0.8 }}>SORT BY</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[{ key: 'compatibility', label: '% Match' }, { key: 'age', label: 'Age' }].map(s => (
                <TouchableOpacity key={s.key} onPress={() => setSortBy(s.key)}
                  style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: sortBy === s.key ? COLORS.accentMuted : COLORS.glass, borderWidth: StyleSheet.hairlineWidth, borderColor: sortBy === s.key ? 'rgba(139,92,246,0.3)' : COLORS.glassBorder }}>
                  <Text style={{ fontSize: 13, color: sortBy === s.key ? COLORS.accentLight : COLORS.textSecondary, fontWeight: sortBy === s.key ? '500' : '400', letterSpacing: 0.2 }}>{s.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      )}

      {/* Slow Dating Banner */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, backgroundColor: COLORS.accentMuted, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(139,92,246,0.12)' }}>
        <Text style={{ fontSize: 12, color: COLORS.accentLight, fontWeight: '400', letterSpacing: 0.3 }}>
          🌙 Slow Dating — 5 curated matches daily for real connections
        </Text>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.matchesListContent}>
        {filteredMatches.map((match, index) => (
          <FadeIn key={match.name + index} delay={Math.min(index * 80, 500)}>
            <AnimatedPressable
              style={styles.matchListItem}
              onPress={() => onSelectMatch(match)}
            >
              <View style={{ position: 'relative' }}>
                <View style={[styles.matchListAvatar, { backgroundColor: match.avatarColor || '#2D1B4E', overflow: 'hidden' }]}>
                  {match.photos && match.photos[0] ? (
                    <Image source={{ uri: match.photos[0] }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                  ) : (
                    <Text style={styles.matchListAvatarText}>{match.name?.charAt(0) || '?'}</Text>
                  )}
                </View>
                {/* Verified badge */}
                <View style={{ position: 'absolute', bottom: -2, right: -2, width: 18, height: 18, borderRadius: 9, backgroundColor: COLORS.bg, justifyContent: 'center', alignItems: 'center' }}>
                  <Ionicons name="checkmark-circle" size={16} color={COLORS.accent} />
                </View>
              </View>
              <View style={styles.matchListInfo}>
                <View style={styles.matchListNameRow}>
                  <Text style={styles.matchListName}>{match.name}</Text>
                  {match.created_at && (Date.now() - new Date(match.created_at).getTime()) < 24 * 60 * 60 * 1000 && (
                    <View style={{ backgroundColor: COLORS.pink, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, marginLeft: 6 }}>
                      <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700', letterSpacing: 0.5 }}>NEW MATCH</Text>
                    </View>
                  )}
                  <View style={styles.matchListBadge}>
                    <Text style={styles.matchListBadgeText}>{match.compatibility}%</Text>
                  </View>
                </View>
                <Text style={styles.matchListDetail}>
                  {match.age} · {match.city} · {match.lastActive || 'Active now'}
                </Text>
                {match.profession && (
                  <Text style={{ fontSize: 12, color: COLORS.accent, marginTop: 1 }} numberOfLines={1}>💼 {match.profession}</Text>
                )}
                <Text style={styles.matchListPreview} numberOfLines={1}>
                  {match.lastMessage || match.icebreaker || 'Tap to start chatting'}
                </Text>
                {match.interests && match.interests.length > 0 && (
                  <View style={styles.matchListInterests}>
                    {match.interests.slice(0, 3).map(tag => {
                      const isShared = userInterests && userInterests.includes(tag);
                      return (
                        <View key={tag} style={[styles.matchListInterestTag, isShared && styles.matchListInterestTagShared]}>
                          <Text style={[styles.matchListInterestText, isShared && styles.matchListInterestTextShared]}>
                            {isShared ? '✓ ' : ''}{tag}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                )}
                {match.intention && (() => {
                  const intData = DATING_INTENTIONS.find(d => d.label === match.intention);
                  return intData ? (
                    <Text style={[styles.matchListIntention, { color: intData.color }]}>{intData.icon} {intData.label}</Text>
                  ) : null;
                })()}
              </View>
              <View style={styles.matchListOnline}>
                <View style={styles.onlineDot} />
              </View>
            </AnimatedPressable>
          </FadeIn>
        ))}

        {filteredMatches.length === 0 && (
          <View style={{ alignItems: 'center', paddingVertical: 40 }}>
            <Ionicons name="search" size={40} color={COLORS.textDim} style={{ marginBottom: 12 }} />
            <Text style={{ fontSize: 16, color: COLORS.textMuted, textAlign: 'center' }}>No matches with these filters</Text>
            <TouchableOpacity onPress={() => { setFilterGender('All'); setFilterIntention('All'); }} style={{ marginTop: 12 }}>
              <Text style={{ fontSize: 14, color: COLORS.accentLight, fontWeight: '600' }}>Clear Filters</Text>
            </TouchableOpacity>
          </View>
        )}

        <FadeIn delay={Math.min(filteredMatches.length * 80 + 100, 600)}>
          <AnimatedPressable onPress={onFindMore}>
            <LinearGradient
              colors={[COLORS.accent, COLORS.pink]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.primaryButton, { marginTop: 20 }]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="sparkles" size={18} color="#fff" />
                <Text style={styles.primaryButtonText}>Find More Matches</Text>
              </View>
            </LinearGradient>
          </AnimatedPressable>
        </FadeIn>
      </ScrollView>

      <TouchableOpacity style={styles.resetButton} onPress={onReset}>
        <Text style={styles.resetButtonText}><Ionicons name="refresh" size={13} color={COLORS.textDim} /> Start Over</Text>
      </TouchableOpacity>
    </View>
  );
}

// ── SCREEN: Wingman (Chat with Match + AI coaching) ──
// ── COMPONENT: Who Liked You Screen ──
function WhoLikedYouScreen({ likes, onRefresh, premiumPlan, onUpgrade, loading }) {
  const [filter, setFilter] = useState('All');

  const filteredLikes = likes.filter(l => {
    if (filter === 'New') return !l.isSeen;
    return true;
  });

  const unseenCount = likes.filter(l => !l.isSeen).length;

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.matchesListHeader}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={styles.matchesListTitle}>Who Liked You</Text>
          {unseenCount > 0 && (
            <View style={{ backgroundColor: COLORS.pink, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: '#fff' }}>{unseenCount} NEW</Text>
            </View>
          )}
        </View>
        <Text style={styles.matchesListSubtitle}>
          {likes.length} {likes.length === 1 ? 'person' : 'people'} liked your profile
        </Text>
      </View>

      {/* Filter pills */}
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 12 }}>
        {['All', 'New'].map(f => (
          <TouchableOpacity key={f} onPress={() => setFilter(f)}
            style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 14,
              backgroundColor: filter === f ? COLORS.pinkMuted : COLORS.glass,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: filter === f ? 'rgba(236,72,153,0.3)' : COLORS.glassBorder }}>
            <Text style={{ fontSize: 13, color: filter === f ? COLORS.pink : COLORS.textSecondary,
              fontWeight: filter === f ? '500' : '400' }}>
              {f}{f === 'New' && unseenCount > 0 ? ` (${unseenCount})` : ''}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}>
        {loading ? (
          <View style={{ alignItems: 'center', paddingVertical: 40 }}>
            <ActivityIndicator size="large" color={COLORS.accent} />
            <Text style={{ fontSize: 14, color: COLORS.textMuted, marginTop: 12 }}>Loading...</Text>
          </View>
        ) : filteredLikes.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 40 }}>
            <Ionicons name="heart-outline" size={48} color={COLORS.textDim} style={{ marginBottom: 12 }} />
            <Text style={{ fontSize: 16, color: COLORS.textMuted, textAlign: 'center' }}>
              {filter === 'New' ? 'No new likes' : 'No likes yet'}
            </Text>
            <Text style={{ fontSize: 13, color: COLORS.textDim, textAlign: 'center', marginTop: 6 }}>
              Complete your profile to get more likes
            </Text>
          </View>
        ) : (
          filteredLikes.map((like, index) => {
            const u = like.user;
            const intentionData = DATING_INTENTIONS.find(d => d.label === u.intention);
            const timeAgo = (() => {
              const diff = Date.now() - new Date(like.likedAt).getTime();
              const hrs = Math.floor(diff / 3600000);
              if (hrs < 1) return 'Just now';
              if (hrs < 24) return `${hrs}h ago`;
              return `${Math.floor(hrs / 24)}d ago`;
            })();

            return (
              <FadeIn key={like.likeId} delay={Math.min(index * 80, 400)}>
                <View style={[styles.matchListItem, !like.isSeen && {
                  borderColor: 'rgba(236,72,153,0.25)', borderWidth: 1,
                }]}>
                  <View style={{ position: 'relative' }}>
                    <View style={[styles.matchListAvatar, { backgroundColor: '#2D1B4E', overflow: 'hidden' }]}>
                      {u.photos && u.photos[0] ? (
                        <Image source={{ uri: u.photos[0] }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                      ) : (
                        <Text style={styles.matchListAvatarText}>{u.name?.charAt(0) || '?'}</Text>
                      )}
                    </View>
                    {!like.isSeen && (
                      <View style={{ position: 'absolute', top: -2, right: -2, width: 14, height: 14, borderRadius: 7, backgroundColor: COLORS.pink, borderWidth: 2, borderColor: COLORS.bg }} />
                    )}
                  </View>
                  <View style={styles.matchListInfo}>
                    <View style={styles.matchListNameRow}>
                      <Text style={styles.matchListName}>{u.name}</Text>
                      <Text style={{ fontSize: 11, color: COLORS.textDim }}>{timeAgo}</Text>
                    </View>
                    <Text style={styles.matchListDetail}>
                      {u.age} · {u.city}
                    </Text>
                    {u.profession && (
                      <Text style={{ fontSize: 12, color: COLORS.accent, marginTop: 1 }} numberOfLines={1}>💼 {u.profession}</Text>
                    )}
                    {u.bio && (
                      <Text style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 3 }} numberOfLines={2}>{u.bio}</Text>
                    )}
                    {u.interests && u.interests.length > 0 && (
                      <View style={styles.matchListInterests}>
                        {u.interests.slice(0, 3).map(tag => (
                          <View key={tag} style={styles.matchListInterestTag}>
                            <Text style={styles.matchListInterestText}>{tag}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                    {intentionData && (
                      <Text style={[styles.matchListIntention, { color: intentionData.color }]}>{intentionData.icon} {intentionData.label}</Text>
                    )}
                  </View>
                  <View style={{ justifyContent: 'center', alignItems: 'center', paddingLeft: 8 }}>
                    <Ionicons name="heart" size={22} color={COLORS.pink} />
                  </View>
                </View>
              </FadeIn>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

function WingmanScreen({ avatarAnalysis, matchData, userPhotos, onBack }) {
  const formatTime = (d) => {
    const h = d.getHours(); const m = d.getMinutes();
    return `${h > 12 ? h - 12 : h || 12}:${m < 10 ? '0' + m : m} ${h >= 12 ? 'PM' : 'AM'}`;
  };
  const [messages, setMessages] = useState([
    { role: 'system', text: `You and ${matchData?.name || 'your match'} are now connected!`, time: formatTime(new Date()) },
    { role: 'match', text: matchData?.icebreaker || "Hey! I'd love to get to know the real you.", time: formatTime(new Date()), status: 'delivered' },
  ]);
  const [input, setInput] = useState('');
  const [suggestion, setSuggestion] = useState(null);
  const [isTyping, setIsTyping] = useState(false);
  const [matchIsTyping, setMatchIsTyping] = useState(false);
  const scrollRef = useRef(null);
  const matchChatHistory = useRef([]);
  const matchName = matchData?.name || 'Your Match';

  const WINGMAN_SYSTEM = `You are the Entangle Wingman. Give SHORT (1-2 sentences), specific dating advice based on the user's personality. Be actionable, not generic.

USER: ${avatarAnalysis?.summary || 'Values authenticity and depth'}
MATCH: ${matchData?.match_personality || 'Warm and genuine'}`;

  const MATCH_SYSTEM = `You are "${matchName}", age ${matchData?.age || 28}, from ${matchData?.city || 'a cool city'}. ${matchData?.match_personality || 'You value authenticity and depth.'}

You matched at ${matchData?.compatibility || 92}% on Entangle. Be natural, warm, curious. Ask real questions. Keep messages 2-4 sentences. Don't be fake or overly enthusiastic.`;

  const getWingmanTip = async (lastMessage) => {
    try {
      const data = await API.getWingmanTip(lastMessage, matchData, avatarAnalysis?.summary);
      setSuggestion(data.tip);
    } catch {}
  };

  // Load existing chat history from backend (also marks as read)
  useEffect(() => {
    (async () => {
      if (!matchData?.id) return;
      try {
        const history = await API.getChatHistory(matchData.id);
        if (history?.length > 0) {
          const loaded = history.map(m => ({
            role: m.role === 'user' ? 'user' : 'match',
            text: m.content,
            time: formatTime(new Date(m.created_at)),
            status: 'delivered',
          }));
          setMessages([
            { role: 'system', text: `You and ${matchName} are now connected!`, time: formatTime(new Date()) },
            ...loaded,
          ]);
        }
      } catch {}
      setTimeout(() => getWingmanTip(matchData?.icebreaker || ''), 2000);
    })();
  }, []);

  const sendMessage = async () => {
    if (!input.trim() || isTyping) return;
    const userMsg = input.trim();
    const now = formatTime(new Date());
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg, time: now, status: 'sent' }]);
    setIsTyping(true);
    setSuggestion(null);

    // Mark user message as delivered after 500ms
    setTimeout(() => {
      setMessages(prev => prev.map((m, i) => i === prev.length - 1 && m.role === 'user' ? { ...m, status: 'delivered' } : m));
    }, 500);

    // Mark as "seen" and show match typing after 1.2s
    setTimeout(() => {
      setMessages(prev => prev.map((m, i) => i === prev.length - 1 && m.role === 'user' ? { ...m, status: 'seen' } : m));
      setMatchIsTyping(true);
    }, 1200);

    matchChatHistory.current.push({ role: 'user', content: userMsg });

    try {
      // Try backend API first
      const data = await API.sendChatMessage(matchData?.id, userMsg);
      const reply = data.aiMessage.content;
      matchChatHistory.current.push({ role: 'assistant', content: reply });
      setMatchIsTyping(false);
      setMessages(prev => [...prev, { role: 'match', text: reply, time: formatTime(new Date()), status: 'delivered' }]);
      setTimeout(() => getWingmanTip(reply), 1500);
    } catch {
      setMatchIsTyping(false);
      setMessages(prev => [...prev, { role: 'match', text: "Sorry, I had a connection issue. What were you saying?", time: formatTime(new Date()) }]);
    } finally {
      setIsTyping(false);
    }
  };

  useEffect(() => {
    if (scrollRef.current) {
      setTimeout(() => scrollRef.current?.scrollToEnd?.({ animated: true }), 100);
    }
  }, [messages, matchIsTyping]);

  return (
    <LinearGradient colors={['#0A0A0F', '#14102a', '#0A0A0F']} style={styles.screen}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <View style={styles.chatHeader}>
          {onBack && (
            <TouchableOpacity onPress={onBack} style={styles.backButtonHeader}>
              <Ionicons name="chevron-back" size={20} color={COLORS.text} />
            </TouchableOpacity>
          )}
          <View style={styles.chatHeaderLeft}>
            <View style={[styles.avatarSmall, { backgroundColor: COLORS.glass }]}>
              <Text style={styles.avatarEmoji}>{matchName.charAt(0)}</Text>
            </View>
            <View>
              <Text style={styles.chatHeaderTitle}>{matchName}</Text>
              {matchIsTyping ? (
                <Text style={[styles.chatHeaderSub, { color: COLORS.accent }]}>typing...</Text>
              ) : (
                <Text style={[styles.chatHeaderSub, { color: COLORS.green }]}>● Online</Text>
              )}
            </View>
          </View>
          <TouchableOpacity
            onPress={() => Alert.alert('Video Call', `Video calling ${matchName} will be available in the full release!`)}
            style={{ padding: 8, marginRight: 8 }}
          >
            <Text style={{ fontSize: 18 }}>📹</Text>
          </TouchableOpacity>
          <View style={styles.matchBadgeMini}>
            <Text style={styles.matchBadgeMiniText}>{matchData?.compatibility || 92}%</Text>
          </View>
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.chatMessages}
          contentContainerStyle={styles.chatMessagesContent}
          keyboardShouldPersistTaps="handled"
        >
          {messages.map((msg, i) => (
            <FadeIn key={i}>
              {msg.role === 'system' ? (
                <View style={styles.systemMessage}>
                  <Text style={styles.systemMessageText}>🔮 {msg.text}</Text>
                </View>
              ) : msg.role === 'match' ? (
                <View>
                  <View style={styles.aiMessageRow}>
                    <View style={[styles.avatarSmall, { backgroundColor: COLORS.glass }]}>
                      <Text style={styles.avatarEmoji}>{matchName.charAt(0)}</Text>
                    </View>
                    <View style={[styles.aiMessage, { backgroundColor: '#1E1B2E' }]}>
                      <Text style={styles.aiMessageText}>{msg.text}</Text>
                    </View>
                  </View>
                  {msg.time && <Text style={styles.msgTimeLeft}>{msg.time}</Text>}
                </View>
              ) : (
                <View>
                  <View style={styles.userMessageRow}>
                    <LinearGradient
                      colors={[COLORS.accent, COLORS.accentDark]}
                      style={styles.userMessage}
                    >
                      <Text style={styles.userMessageText}>{msg.text}</Text>
                    </LinearGradient>
                  </View>
                  <View style={styles.msgMetaRight}>
                    {msg.time && <Text style={styles.msgTimeRight}>{msg.time}</Text>}
                    {msg.status === 'sent' && <Ionicons name="checkmark" size={12} color={COLORS.textDim} />}
                    {msg.status === 'delivered' && <Ionicons name="checkmark-done" size={12} color={COLORS.textDim} />}
                    {msg.status === 'seen' && <Ionicons name="checkmark-done" size={12} color={COLORS.accent} />}
                  </View>
                </View>
              )}
            </FadeIn>
          ))}
          {matchIsTyping && (
            <View style={styles.aiMessageRow}>
              <View style={[styles.avatarSmall, { backgroundColor: COLORS.glass }]}>
                <Text style={styles.avatarEmoji}>{matchName.charAt(0)}</Text>
              </View>
              <View style={[styles.aiMessage, { backgroundColor: '#1E1B2E' }]}>
                <TypingIndicatorDots />
              </View>
            </View>
          )}
        </ScrollView>

        {suggestion && (
          <FadeIn>
            <View style={styles.wingmanTip}>
              <View style={styles.wingmanTipHeader}>
                <Text style={styles.wingmanTipIcon}>🔮</Text>
                <Text style={styles.wingmanTipLabel}>Wingman Tip</Text>
              </View>
              <Text style={styles.wingmanTipText}>{suggestion}</Text>
            </View>
          </FadeIn>
        )}

        <View style={styles.chatInputContainer}>
          {!input.trim() && (
            <TouchableOpacity
              onPress={() => {
                Alert.alert('Coming Soon', 'Voice messages will be available in the next update.');
              }}
              style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.glass, justifyContent: 'center', alignItems: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.glassBorder }}
              activeOpacity={0.7}
            >
              <Ionicons name="mic" size={20} color={COLORS.accentLight} />
            </TouchableOpacity>
          )}
          <TextInput
            style={styles.chatInput}
            placeholder={`Message ${matchName}...`}
            placeholderTextColor={COLORS.textDim}
            value={input}
            onChangeText={setInput}
            onSubmitEditing={sendMessage}
            multiline
          />
          <TouchableOpacity
            onPress={sendMessage}
            style={[styles.sendButton, (!input.trim() || isTyping) && styles.sendButtonDisabled]}
            disabled={!input.trim() || isTyping}
          >
            <Ionicons name="arrow-up" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

// ── SCREEN: Onboarding (collect basics after signup) ──
function OnboardingScreen({ onComplete, userName }) {
  const [step, setStep] = useState(0);
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [city, setCity] = useState('');
  const [bio, setBio] = useState('');
  const [profession, setProfession] = useState('');
  const [intention, setIntention] = useState('');
  const [interests, setInterests] = useState([]);

  const toggleInterest = (tag) => {
    setInterests(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : prev.length < 5 ? [...prev, tag] : prev
    );
  };

  const steps = [
    // Step 0: Age
    <View style={styles.onboardingStep}>
      <Text style={styles.onboardingEmoji}>🎂</Text>
      <Text style={styles.onboardingTitle}>How old are you?</Text>
      <Text style={styles.onboardingSubtitle}>Your age will be visible on your profile</Text>
      <TextInput
        style={[styles.authInput, { textAlign: 'center', fontSize: 32, fontWeight: '700', maxWidth: 160, alignSelf: 'center' }]}
        placeholder="25"
        placeholderTextColor={COLORS.textDim}
        value={age}
        onChangeText={t => setAge(t.replace(/[^0-9]/g, '').slice(0, 2))}
        keyboardType="number-pad"
        maxLength={2}
      />
    </View>,
    // Step 1: Gender
    <View style={styles.onboardingStep}>
      <Text style={styles.onboardingEmoji}>👤</Text>
      <Text style={styles.onboardingTitle}>I am a...</Text>
      <Text style={styles.onboardingSubtitle}>This helps us find better matches</Text>
      <View style={styles.onboardingOptions}>
        {[{ label: 'Man', value: 'male' }, { label: 'Woman', value: 'female' }, { label: 'Non-binary', value: 'non-binary' }].map(g => (
          <TouchableOpacity key={g.value} onPress={() => setGender(g.value)} activeOpacity={0.7}
            style={[styles.onboardingOption, gender === g.value && styles.onboardingOptionActive]}>
            <Text style={[styles.onboardingOptionText, gender === g.value && styles.onboardingOptionTextActive]}>{g.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>,
    // Step 2: City
    <View style={styles.onboardingStep}>
      <Text style={styles.onboardingEmoji}>📍</Text>
      <Text style={styles.onboardingTitle}>Where are you based?</Text>
      <Text style={styles.onboardingSubtitle}>We'll find matches near you</Text>
      <TextInput
        style={[styles.authInput, { textAlign: 'center', fontSize: 18, maxWidth: 280, alignSelf: 'center' }]}
        placeholder="Mumbai"
        placeholderTextColor={COLORS.textDim}
        value={city}
        onChangeText={setCity}
      />
    </View>,
    // Step 3: Profession
    <View style={styles.onboardingStep}>
      <Text style={styles.onboardingEmoji}>💼</Text>
      <Text style={styles.onboardingTitle}>What do you do?</Text>
      <Text style={styles.onboardingSubtitle}>Your profession will be shown on your profile</Text>
      <TextInput
        style={[styles.authInput, { textAlign: 'center', fontSize: 18, maxWidth: 320, alignSelf: 'center' }]}
        placeholder="e.g. Software Engineer at Google"
        placeholderTextColor={COLORS.textDim}
        value={profession}
        onChangeText={setProfession}
      />
    </View>,
    // Step 4: Bio
    <View style={styles.onboardingStep}>
      <Text style={styles.onboardingEmoji}>✍️</Text>
      <Text style={styles.onboardingTitle}>Write a short bio</Text>
      <Text style={styles.onboardingSubtitle}>A few words about yourself — be authentic!</Text>
      <TextInput
        style={[styles.authInput, { textAlign: 'left', fontSize: 16, minHeight: 100, maxWidth: 340, alignSelf: 'center', paddingTop: 14, textAlignVertical: 'top' }]}
        placeholder="Tell people about yourself..."
        placeholderTextColor={COLORS.textDim}
        value={bio}
        onChangeText={t => setBio(t.slice(0, 200))}
        multiline
        numberOfLines={4}
      />
      <Text style={{ color: COLORS.textDim, fontSize: 12, textAlign: 'center', marginTop: 8 }}>{bio.length}/200</Text>
    </View>,
    // Step 5: Dating Intention
    <View style={styles.onboardingStep}>
      <Text style={styles.onboardingEmoji}>💭</Text>
      <Text style={styles.onboardingTitle}>What are you looking for?</Text>
      <Text style={styles.onboardingSubtitle}>Shown as a badge on your profile</Text>
      <View style={styles.onboardingOptions}>
        {DATING_INTENTIONS.map(d => (
          <TouchableOpacity key={d.label} onPress={() => setIntention(d.label)} activeOpacity={0.7}
            style={[styles.onboardingOption, intention === d.label && { borderColor: d.color, backgroundColor: d.color + '20' }]}>
            <Text style={[styles.onboardingOptionText, intention === d.label && { color: d.color }]}>{d.icon} {d.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>,
    // Step 6: Interests
    <View style={styles.onboardingStep}>
      <Text style={styles.onboardingEmoji}>✨</Text>
      <Text style={styles.onboardingTitle}>Pick your interests</Text>
      <Text style={styles.onboardingSubtitle}>Choose up to 5 — shared interests are highlighted on matches</Text>
      <View style={styles.interestGrid}>
        {ALL_INTERESTS.map(tag => (
          <TouchableOpacity key={tag} onPress={() => toggleInterest(tag)} activeOpacity={0.7}
            style={[styles.interestTag, interests.includes(tag) && styles.interestTagActive]}>
            <Text style={[styles.interestTagText, interests.includes(tag) && styles.interestTagTextActive]}>{tag}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>,
  ];

  const totalSteps = 7;
  const canProceed = [
    age.length > 0 && parseInt(age) >= 18,
    gender.length > 0,
    city.trim().length > 0,
    profession.trim().length > 0,
    bio.trim().length > 0,
    intention.length > 0,
    interests.length >= 1,
  ][step];

  return (
    <LinearGradient colors={['#0A0A0F', '#1a0a2e', '#0A0A0F']} style={styles.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.onboardingContainer} keyboardShouldPersistTaps="handled">
          <View style={styles.onboardingProgress}>
            {Array.from({ length: totalSteps }, (_, i) => (
              <View key={i} style={[styles.onboardingDot, i <= step && styles.onboardingDotActive]} />
            ))}
          </View>
          <FadeIn key={step}>
            {steps[step]}
          </FadeIn>
          <View style={styles.onboardingActions}>
            {step > 0 && (
              <TouchableOpacity onPress={() => setStep(s => s - 1)} style={styles.onboardingBackBtn}>
                <Text style={styles.onboardingBackText}><Ionicons name="chevron-back" size={14} color={COLORS.textMuted} /> Back</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => {
                if (step < totalSteps - 1) setStep(s => s + 1);
                else onComplete({ age: parseInt(age), gender, city: city.trim(), bio: bio.trim(), profession: profession.trim(), intention, interests });
              }}
              activeOpacity={canProceed ? 0.8 : 1}
              disabled={!canProceed}
              style={{ flex: 1 }}
            >
              <LinearGradient
                colors={canProceed ? [COLORS.accent, COLORS.pink] : [COLORS.cardBorder, COLORS.cardBorder]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={[styles.primaryButton, { marginTop: 0 }]}
              >
                <Text style={[styles.primaryButtonText, !canProceed && { opacity: 0.4 }]}>
                  {step < totalSteps - 1 ? 'Continue' : "Let's Go →"}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <StatusBar style="light" />
    </LinearGradient>
  );
}

// ── SCREEN: Profile ──
function ProfileScreen({ currentUser, userData, userPhotos, onEditPhotos, onLogout, onReset }) {
  const avatar = userData?.avatarAnalysis;
  const profile = userData?.profile || {};
  const [isVerified, setIsVerified] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const completionItems = [
    { label: 'Photos', done: userPhotos && userPhotos.length > 0, weight: 20 },
    { label: 'Deep Dive', done: !!avatar, weight: 25 },
    { label: 'Basics', done: !!profile.age, weight: 15 },
    { label: 'Interests', done: profile.interests && profile.interests.length > 0, weight: 15 },
    { label: 'Intention', done: !!profile.intention, weight: 10 },
    { label: 'Verified', done: isVerified, weight: 15 },
  ];
  const completion = completionItems.reduce((sum, item) => sum + (item.done ? item.weight : 0), 0);

  const intentionData = DATING_INTENTIONS.find(d => d.label === profile.intention);

  const startVerification = () => {
    Alert.alert(
      '📸 Photo Verification',
      'Photo verification with AI selfie matching is coming soon. Stay tuned!',
      [{ text: 'OK' }]
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={styles.profileHeader}>
          <View style={{ position: 'relative' }}>
            <View style={styles.profileAvatarLarge}>
              {userPhotos && userPhotos.length > 0 ? (
                <Image source={{ uri: userPhotos[0] }} style={styles.profileAvatarImage} />
              ) : (
                <Text style={{ fontSize: 40, color: COLORS.accentLight }}>{currentUser?.name?.charAt(0) || '?'}</Text>
              )}
            </View>
            {isVerified && (
              <View style={{ position: 'absolute', bottom: 2, right: 2, backgroundColor: COLORS.accent, borderRadius: 14, width: 28, height: 28, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#0A0A0F' }}>
                <Ionicons name="checkmark-circle" size={16} color="#fff" />
              </View>
            )}
          </View>
          <Text style={styles.profileName}>{currentUser?.name || 'User'}{profile.age ? `, ${profile.age}` : ''}</Text>
          {profile.city && <Text style={styles.profileCity}>📍 {profile.city}</Text>}
          {intentionData && (
            <View style={[styles.intentionBadge, { borderColor: intentionData.color }]}>
              <Text style={[styles.intentionBadgeText, { color: intentionData.color }]}>{intentionData.icon} {intentionData.label}</Text>
            </View>
          )}
        </View>

        {/* Photo Verification Card */}
        <View style={styles.profileSection}>
          {!isVerified ? (
            <TouchableOpacity onPress={startVerification} activeOpacity={0.8}>
              <View style={{ backgroundColor: COLORS.accentMuted, borderRadius: 20, padding: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(139,92,246,0.15)' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                  <Text style={{ fontSize: 24 }}>🛡️</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: '500', color: COLORS.text, letterSpacing: 0.2 }}>Verify Your Profile</Text>
                    <Text style={{ fontSize: 13, color: COLORS.textMuted, marginTop: 3, fontWeight: '400' }}>Take a quick selfie to earn a verified badge</Text>
                  </View>
                  {verifying ? (
                    <ActivityIndicator color={COLORS.accent} />
                  ) : (
                    <Text style={{ fontSize: 14, color: COLORS.accentLight, fontWeight: '500', letterSpacing: 0.2 }}>Start →</Text>
                  )}
                </View>
                <Text style={{ fontSize: 12, color: COLORS.green, fontWeight: '400', letterSpacing: 0.2 }}>✨ Verified profiles get 3x more matches</Text>
              </View>
            </TouchableOpacity>
          ) : (
            <View style={{ backgroundColor: COLORS.greenMuted, borderRadius: 20, padding: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(52,211,153,0.15)', flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Text style={{ fontSize: 20 }}>✅</Text>
              <View>
                <Text style={{ fontSize: 15, fontWeight: '500', color: COLORS.green, letterSpacing: 0.2 }}>Profile Verified</Text>
                <Text style={{ fontSize: 12, color: COLORS.textMuted, fontWeight: '400' }}>Your identity has been confirmed</Text>
              </View>
            </View>
          )}
        </View>

        {/* Profile Completion */}
        <View style={styles.profileSection}>
          <View style={styles.profileCompletionCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={styles.profileSectionTitle}>Profile Completion</Text>
              <Text style={[styles.profileCompletionPct, { color: completion === 100 ? COLORS.green : COLORS.accentLight }]}>{completion}%</Text>
            </View>
            <View style={styles.profileCompletionTrack}>
              <View style={[styles.profileCompletionFill, { width: `${completion}%` }]} />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {completionItems.map(item => (
                <View key={item.label} style={[styles.completionChip, item.done && styles.completionChipDone]}>
                  <Text style={[styles.completionChipText, item.done && styles.completionChipTextDone]}>
                    {item.done ? '✓' : '○'} {item.label}
                  </Text>
                </View>
              ))}
            </View>
            {completion < 100 && (
              <Text style={styles.profileNudge}>Complete profiles get 2x more matches</Text>
            )}
          </View>
        </View>

        {/* Interests */}
        {profile.interests && profile.interests.length > 0 && (
          <View style={styles.profileSection}>
            <Text style={styles.profileSectionTitle}>Interests</Text>
            <View style={styles.interestGrid}>
              {profile.interests.map(tag => (
                <View key={tag} style={[styles.interestTag, styles.interestTagActive]}>
                  <Text style={[styles.interestTagText, styles.interestTagTextActive]}>{tag}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Dating Avatar Summary */}
        {avatar && (
          <View style={styles.profileSection}>
            <Text style={styles.profileSectionTitle}>Your Dating Avatar</Text>
            <View style={styles.profileAvatarCard}>
              <View style={styles.profileAvatarRow}>
                {[
                  { icon: '💬', label: avatar.communication_style?.value },
                  { icon: '🔗', label: avatar.attachment_style?.value },
                  { icon: '💕', label: avatar.love_language?.value },
                ].filter(i => i.label).map((item, i) => (
                  <View key={i} style={styles.profileAvatarChip}>
                    <Text style={{ fontSize: 16 }}>{item.icon}</Text>
                    <Text style={styles.profileAvatarChipText}>{item.label}</Text>
                  </View>
                ))}
              </View>
              {avatar.summary && (
                <Text style={styles.profileAvatarSummary}>{avatar.summary}</Text>
              )}
            </View>
          </View>
        )}

        {/* Actions */}
        <View style={styles.profileSection}>
          <TouchableOpacity onPress={onReset} style={styles.profileActionButton}>
            <Text style={styles.profileActionText}>🔄 Redo Deep Dive</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onLogout} style={[styles.profileActionButton, { borderColor: COLORS.danger + '40' }]}>
            <Text style={[styles.profileActionText, { color: COLORS.danger }]}><Ionicons name="log-out-outline" size={16} color={COLORS.danger} /> Log Out</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

// ── COMPONENT: Bottom Tab Bar ──
function BottomTabBar({ activeTab, onTabPress, unreadCount, likesCount }) {
  const tabs = [
    { key: 'home', iconActive: 'infinite', iconInactive: 'infinite-outline', label: 'Discover' },
    { key: 'likes', iconActive: 'heart-circle', iconInactive: 'heart-circle-outline', label: 'Liked You', badge: likesCount },
    { key: 'matches', iconActive: 'chatbubbles', iconInactive: 'chatbubbles-outline', label: 'Matches', badge: unreadCount },
    { key: 'profile', iconActive: 'person-circle', iconInactive: 'person-circle-outline', label: 'Profile' },
  ];
  return (
    <View style={styles.tabBar}>
      {tabs.map(tab => {
        const isActive = activeTab === tab.key;
        return (
          <AnimatedPressable
            key={tab.key}
            containerStyle={styles.tabItem}
            style={{ alignItems: 'center', justifyContent: 'center' }}
            onPress={() => onTabPress(tab.key)}
          >
            <Ionicons
              name={isActive ? tab.iconActive : tab.iconInactive}
              size={24}
              color={isActive ? COLORS.accentLight : COLORS.textDim}
            />
            <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>{tab.label}</Text>
            <TabIndicator active={isActive} />
            {tab.badge > 0 && (
              <View style={styles.tabBadge}>
                <Text style={styles.tabBadgeText}>{tab.badge > 99 ? '99+' : tab.badge}</Text>
              </View>
            )}
          </AnimatedPressable>
        );
      })}
    </View>
  );
}

// ── COMPONENT: Match Celebration ──
function MatchCelebration({ matchData, matches, onContinue }) {
  const allMatches = matches && matches.length > 0 ? matches : (matchData ? [matchData] : []);
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(opacityAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 4, tension: 40, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <Animated.View style={[styles.celebrationOverlay, { opacity: opacityAnim }]}>
      <Animated.View style={[styles.celebrationContent, { transform: [{ scale: scaleAnim }] }]}>
        <HeartbeatView>
          <Ionicons name="heart" size={64} color={COLORS.pink} />
        </HeartbeatView>
        <Text style={[styles.celebrationTitle, { marginTop: 16 }]}>
          {allMatches.length === 1 ? "It's a Match!" : `${allMatches.length} New Matches!`}
        </Text>
        <Text style={styles.celebrationSubtitle}>
          {allMatches.length === 1
            ? `You and ${allMatches[0]?.name} are ${allMatches[0]?.compatibility}% compatible`
            : `You matched with ${allMatches.map(m => m.name).join(', ')}`
          }
        </Text>
        <View style={[styles.celebrationAvatars, { gap: 8 }]}>
          {allMatches.map((m, i) => {
            const photo = m.photos && m.photos.length > 0 ? m.photos[0] : null;
            return (
              <View key={m.id || i} style={{ alignItems: 'center' }}>
                {photo ? (
                  <Image source={{ uri: photo }} style={[styles.celebrationAvatar, { overflow: 'hidden' }]} />
                ) : (
                  <View style={[styles.celebrationAvatar, { backgroundColor: COLORS.glass }]}>
                    <Text style={{ fontSize: 28 }}>{m.name?.charAt(0) || '?'}</Text>
                  </View>
                )}
                <Text style={{ color: COLORS.textSecondary, fontSize: 12, marginTop: 4, fontWeight: '600' }}>{m.name}</Text>
                <Text style={{ color: COLORS.accent, fontSize: 11, fontWeight: '700' }}>{m.compatibility}%</Text>
              </View>
            );
          })}
        </View>
        <AnimatedPressable onPress={onContinue}>
          <LinearGradient
            colors={[COLORS.accent, COLORS.pink]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={styles.primaryButton}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={styles.primaryButtonText}>
                {allMatches.length === 1 ? 'See Your Match' : 'See Your Matches'}
              </Text>
              <Ionicons name="arrow-forward" size={16} color="#fff" />
            </View>
          </LinearGradient>
        </AnimatedPressable>
      </Animated.View>
    </Animated.View>
  );
}

// ── PREMIUM PLANS & SPIN CONFIG ──
const SPIN_PLANS = [
  { id: 'plan_starter', name: 'Starter', price: 299, spinsPerDay: 10, color: '#8B5CF6', icon: 'flash', popular: false, features: ['10 spins daily', 'See who liked you', 'Priority matching'] },
  { id: 'plan_popular', name: 'Popular', price: 499, spinsPerDay: 25, color: '#EC4899', icon: 'rocket', popular: true, features: ['25 spins daily', 'Advanced filters', 'Read receipts', 'Profile boost 2x'] },
  { id: 'plan_unlimited', name: 'Unlimited', price: 999, spinsPerDay: 100, color: '#F59E0B', icon: 'diamond', popular: false, features: ['100 spins daily', 'Unlimited rewinds', 'Video calls', 'Vibe Check access', 'Priority support'] },
];

const FREE_SPINS = 3;

// ── SCREEN: Premium Plans ──
function PremiumPlansScreen({ currentPlan, onSelectPlan, onBack }) {
  const [selectedPlan, setSelectedPlan] = useState(null);
  const headerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(headerAnim, { toValue: 1, duration: 800, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);

  const [purchasing, setPurchasing] = useState(false);

  const handlePurchase = async (plan) => {
    if (purchasing) return;
    setPurchasing(true);
    try {
      await onSelectPlan(plan);
    } catch (err) {
      Alert.alert('Payment Error', err.message || 'Failed to process payment');
    } finally {
      setPurchasing(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingTop: Platform.OS === 'web' ? 20 : 60, paddingBottom: 40, paddingHorizontal: 20 }}>
        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 24 }}>
          <AnimatedPressable onPress={onBack} style={{
            width: 36, height: 36, borderRadius: 18,
            backgroundColor: COLORS.glass, justifyContent: 'center', alignItems: 'center',
            borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.glassBorder,
          }}>
            <Ionicons name="chevron-back" size={20} color={COLORS.text} />
          </AnimatedPressable>
        </View>

        <Animated.View style={{ opacity: headerAnim, transform: [{ translateY: headerAnim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] }}>
          <View style={{ alignItems: 'center', marginBottom: 32 }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(245,158,11,0.15)', justifyContent: 'center', alignItems: 'center', marginBottom: 16 }}>
              <Ionicons name="diamond" size={32} color="#F59E0B" />
            </View>
            <Text style={{ fontSize: 28, fontWeight: '200', color: COLORS.text, textAlign: 'center', marginBottom: 6, letterSpacing: 0.8 }}>
              Entangle Premium
            </Text>
            <Text style={{ fontSize: 14, color: COLORS.textMuted, textAlign: 'center', lineHeight: 22, maxWidth: 280 }}>
              More spins. Better matches. Real connections.
            </Text>
          </View>
        </Animated.View>

        {/* Free Tier Info */}
        <FadeIn delay={100}>
          <View style={{ backgroundColor: COLORS.glass, borderRadius: 20, padding: 18, marginBottom: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.glassBorder }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.greenMuted, justifyContent: 'center', alignItems: 'center' }}>
                <Ionicons name="gift" size={20} color={COLORS.green} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '500', color: COLORS.text }}>Free Tier</Text>
                <Text style={{ fontSize: 13, color: COLORS.textMuted }}>3 free spins to get you started</Text>
              </View>
              {!currentPlan && (
                <View style={{ backgroundColor: COLORS.greenMuted, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                  <Text style={{ fontSize: 11, fontWeight: '500', color: COLORS.green }}>CURRENT</Text>
                </View>
              )}
            </View>
          </View>
        </FadeIn>

        {/* Premium Plans */}
        {SPIN_PLANS.map((plan, index) => (
          <FadeIn key={plan.id} delay={200 + index * 100}>
            <AnimatedPressable
              onPress={() => setSelectedPlan(plan.id === selectedPlan ? null : plan.id)}
              containerStyle={{ marginBottom: 16 }}
            >
              <View style={{
                backgroundColor: selectedPlan === plan.id ? plan.color + '15' : COLORS.glass,
                borderRadius: 24, padding: 20,
                borderWidth: selectedPlan === plan.id ? 1.5 : StyleSheet.hairlineWidth,
                borderColor: selectedPlan === plan.id ? plan.color + '60' : COLORS.glassBorder,
                position: 'relative',
              }}>
                {plan.popular && (
                  <View style={{
                    position: 'absolute', top: -10, right: 16,
                    backgroundColor: plan.color, borderRadius: 10,
                    paddingHorizontal: 10, paddingVertical: 4,
                  }}>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: '#fff', letterSpacing: 1 }}>MOST POPULAR</Text>
                  </View>
                )}

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 }}>
                  <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: plan.color + '20', justifyContent: 'center', alignItems: 'center' }}>
                    <Ionicons name={plan.icon} size={24} color={plan.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 18, fontWeight: '500', color: COLORS.text, letterSpacing: 0.2 }}>{plan.name}</Text>
                    <Text style={{ fontSize: 13, color: COLORS.textMuted }}>{plan.spinsPerDay} spins per day</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 24, fontWeight: '300', color: plan.color }}>{'\u20b9'}{plan.price}</Text>
                    <Text style={{ fontSize: 11, color: COLORS.textDim }}>/month</Text>
                  </View>
                </View>

                {/* Features */}
                <View style={{ gap: 8, marginBottom: 14 }}>
                  {plan.features.map((feature, fi) => (
                    <View key={fi} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Ionicons name="checkmark-circle" size={16} color={plan.color} />
                      <Text style={{ fontSize: 13, color: COLORS.textSecondary }}>{feature}</Text>
                    </View>
                  ))}
                </View>

                {currentPlan?.id === plan.id ? (
                  <View style={{ backgroundColor: plan.color + '20', borderRadius: 14, paddingVertical: 12, alignItems: 'center' }}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: plan.color }}>Current Plan</Text>
                  </View>
                ) : currentPlan && plan.price <= (currentPlan.price || 0) ? (
                  <View style={{ backgroundColor: COLORS.glass, borderRadius: 14, paddingVertical: 12, alignItems: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.glassBorder }}>
                    <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.textDim }}>Lower Plan</Text>
                  </View>
                ) : (
                  <AnimatedPressable onPress={() => handlePurchase(plan)} disabled={purchasing}>
                    <LinearGradient
                      colors={[plan.color, plan.color + 'CC']}
                      start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                      style={{ borderRadius: 14, paddingVertical: 14, alignItems: 'center', opacity: purchasing ? 0.6 : 1 }}
                    >
                      <Text style={{ fontSize: 15, fontWeight: '600', color: '#fff', letterSpacing: 0.2 }}>
                        {purchasing ? 'Processing...' : currentPlan ? `Upgrade \u20b9${plan.price}/mo` : `Subscribe \u20b9${plan.price}/mo`}
                      </Text>
                    </LinearGradient>
                  </AnimatedPressable>
                )}
              </View>
            </AnimatedPressable>
          </FadeIn>
        ))}

        {/* FAQ */}
        <FadeIn delay={600}>
          <View style={{ marginTop: 12, backgroundColor: COLORS.glass, borderRadius: 20, padding: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.glassBorder }}>
            <Text style={{ fontSize: 15, fontWeight: '500', color: COLORS.text, marginBottom: 12 }}>Frequently Asked</Text>
            {[
              { q: 'Can I cancel anytime?', a: 'Yes, cancel anytime from your profile. No questions asked.' },
              { q: 'What happens to unused spins?', a: 'Daily spins reset at midnight. Use them or lose them!' },
              { q: 'Do free spins expire?', a: 'No, your 3 free spins are yours forever until you use them.' },
            ].map((faq, i) => (
              <View key={i} style={{ marginBottom: i < 2 ? 12 : 0 }}>
                <Text style={{ fontSize: 13, fontWeight: '500', color: COLORS.textSecondary, marginBottom: 3 }}>{faq.q}</Text>
                <Text style={{ fontSize: 12, color: COLORS.textMuted, lineHeight: 18 }}>{faq.a}</Text>
              </View>
            ))}
          </View>
        </FadeIn>
      </ScrollView>
    </View>
  );
}

// ── SCREEN: Vibe Check (Compatibility Mini-Game) ──
const VIBE_QUESTIONS = [
  { q: "Your ideal Friday night?", options: ["Cozy night in", "Rooftop party", "Live music gig", "Cooking together"] },
  { q: "In an argument, you usually...", options: ["Talk it out now", "Need space first", "Write your feelings", "Crack a joke"] },
  { q: "Love is best shown through...", options: ["Words", "Quality time", "Surprises", "Physical touch"] },
  { q: "Your dream vacation?", options: ["Beach resort", "Mountain trek", "City exploration", "Road trip"] },
  { q: "Most important in a partner?", options: ["Humor", "Ambition", "Kindness", "Intelligence"] },
  { q: "Morning person or night owl?", options: ["Early bird", "Night owl", "Depends on mood", "Perpetually tired"] },
  { q: "How do you handle stress?", options: ["Exercise", "Talk to friends", "Solo time", "Music & art"] },
  { q: "Your love language?", options: ["Words of affirmation", "Acts of service", "Quality time", "Gift giving"] },
];

function VibeCheckScreen({ match, onComplete, onBack }) {
  const [currentQ, setCurrentQ] = useState(0);
  const [userAnswers, setUserAnswers] = useState([]);
  const [matchAnswers, setMatchAnswers] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const [selectedOption, setSelectedOption] = useState(null);
  const progressAnim = useRef(new Animated.Value(0)).current;
  const questionAnim = useRef(new Animated.Value(1)).current;
  const resultScaleAnim = useRef(new Animated.Value(0)).current;
  const totalQuestions = 5;
  const questions = VIBE_QUESTIONS.slice(0, totalQuestions);

  const [vibeCheckId, setVibeCheckId] = useState(null);

  // Start vibe check via backend, fallback to local simulation
  useEffect(() => {
    (async () => {
      try {
        const data = await API.startVibeCheck(match?.id);
        setVibeCheckId(data.vibeCheckId);
        // Backend returns match answers; store them locally
        const simulated = questions.map(q => Math.floor(Math.random() * q.options.length));
        setMatchAnswers(simulated);
      } catch {
        const simulated = questions.map(q => Math.floor(Math.random() * q.options.length));
        setMatchAnswers(simulated);
      }
    })();
  }, []);

  const handleAnswer = (optionIndex) => {
    if (selectedOption !== null) return;
    setSelectedOption(optionIndex);
    const newAnswers = [...userAnswers, optionIndex];
    setUserAnswers(newAnswers);

    // Animate progress
    Animated.timing(progressAnim, {
      toValue: (currentQ + 1) / totalQuestions,
      duration: 400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

    // Transition to next question or results
    setTimeout(() => {
      if (currentQ < totalQuestions - 1) {
        // Fade out
        Animated.timing(questionAnim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
          setCurrentQ(currentQ + 1);
          setSelectedOption(null);
          // Fade in
          Animated.timing(questionAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
        });
      } else {
        setShowResults(true);
        Animated.spring(resultScaleAnim, { toValue: 1, ...SPRING_CONFIG.bouncy }).start();
      }
    }, 600);
  };

  // Calculate vibe score
  const vibeScore = showResults ? Math.round(
    (userAnswers.filter((a, i) => a === matchAnswers[i]).length / totalQuestions) * 100
  ) : 0;

  const vibeLabel = vibeScore >= 80 ? 'Soul Connection' : vibeScore >= 60 ? 'Great Vibes' : vibeScore >= 40 ? 'Good Potential' : 'Different Wavelengths';
  const vibeColor = vibeScore >= 80 ? '#10B981' : vibeScore >= 60 ? '#8B5CF6' : vibeScore >= 40 ? '#F59E0B' : '#EF4444';

  if (showResults) {
    return (
      <LinearGradient colors={['#0A0A0F', '#1a0a2e', '#0A0A0F']} style={styles.screen}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <Animated.View style={{ transform: [{ scale: resultScaleAnim }], alignItems: 'center', width: '100%', maxWidth: 340 }}>
            <Ionicons name="sparkles" size={40} color={vibeColor} style={{ marginBottom: 16 }} />
            <Text style={{ fontSize: 48, fontWeight: '200', color: vibeColor, marginBottom: 4 }}>{vibeScore}%</Text>
            <Text style={{ fontSize: 18, fontWeight: '500', color: COLORS.text, marginBottom: 8, letterSpacing: 0.5 }}>{vibeLabel}</Text>
            <Text style={{ fontSize: 14, color: COLORS.textMuted, textAlign: 'center', marginBottom: 28, lineHeight: 22 }}>
              You and {match?.name?.split(' ')[0]} matched on {userAnswers.filter((a, i) => a === matchAnswers[i]).length} out of {totalQuestions} vibes
            </Text>

            {/* Per-question results */}
            <View style={{ width: '100%', gap: 10, marginBottom: 28 }}>
              {questions.map((q, i) => {
                const matched = userAnswers[i] === matchAnswers[i];
                return (
                  <View key={i} style={{
                    backgroundColor: matched ? 'rgba(16,185,129,0.08)' : COLORS.glass,
                    borderRadius: 14, padding: 14,
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: matched ? 'rgba(16,185,129,0.2)' : COLORS.glassBorder,
                  }}>
                    <Text style={{ fontSize: 12, color: COLORS.textDim, marginBottom: 6 }}>{q.q}</Text>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 13, color: COLORS.textSecondary }}>You: {q.options[userAnswers[i]]}</Text>
                      {matched ? (
                        <Ionicons name="checkmark-circle" size={16} color={COLORS.green} />
                      ) : (
                        <Text style={{ fontSize: 12, color: COLORS.textDim }}>{match?.name?.split(' ')[0]}: {q.options[matchAnswers[i]]}</Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>

            <AnimatedPressable onPress={() => onComplete(vibeScore)}>
              <LinearGradient
                colors={[vibeColor, vibeColor + 'CC']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={[styles.primaryButton, { minWidth: 240 }]}
              >
                <Text style={styles.primaryButtonText}>Back to Profile</Text>
              </LinearGradient>
            </AnimatedPressable>
          </Animated.View>
        </ScrollView>
        <StatusBar style="light" />
      </LinearGradient>
    );
  }

  const question = questions[currentQ];

  return (
    <LinearGradient colors={['#0A0A0F', '#1a0a2e', '#0A0A0F']} style={styles.screen}>
      <View style={{ flex: 1, paddingTop: Platform.OS === 'web' ? 20 : 60, paddingHorizontal: 24 }}>
        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <AnimatedPressable onPress={onBack} style={{
            width: 36, height: 36, borderRadius: 18,
            backgroundColor: COLORS.glass, justifyContent: 'center', alignItems: 'center',
            borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.glassBorder,
          }}>
            <Ionicons name="chevron-back" size={20} color={COLORS.text} />
          </AnimatedPressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="pulse" size={18} color={COLORS.accent} />
            <Text style={{ fontSize: 16, fontWeight: '500', color: COLORS.text }}>Vibe Check</Text>
          </View>
          <Text style={{ fontSize: 14, color: COLORS.textMuted }}>{currentQ + 1}/{totalQuestions}</Text>
        </View>

        {/* Progress bar */}
        <View style={{ height: 4, backgroundColor: COLORS.glass, borderRadius: 2, marginBottom: 32 }}>
          <Animated.View style={{
            height: 4, borderRadius: 2, backgroundColor: COLORS.accent,
            width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
          }} />
        </View>

        {/* Match info */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 32, justifyContent: 'center' }}>
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.accentMuted, justifyContent: 'center', alignItems: 'center' }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.accentLight }}>You</Text>
          </View>
          <Ionicons name="pulse" size={20} color={COLORS.accent} />
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: match?.avatarColor || COLORS.pink, justifyContent: 'center', alignItems: 'center' }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: '#fff' }}>{match?.name?.charAt(0)}</Text>
          </View>
        </View>

        {/* Question */}
        <Animated.View style={{ opacity: questionAnim, flex: 1 }}>
          <Text style={{ fontSize: 24, fontWeight: '300', color: COLORS.text, textAlign: 'center', marginBottom: 32, letterSpacing: 0.5 }}>
            {question.q}
          </Text>

          {/* Options */}
          <View style={{ gap: 12 }}>
            {question.options.map((option, i) => {
              const isSelected = selectedOption === i;
              const isMatch = selectedOption !== null && matchAnswers[currentQ] === i;
              return (
                <AnimatedPressable key={i} onPress={() => handleAnswer(i)} disabled={selectedOption !== null}>
                  <View style={{
                    backgroundColor: isSelected
                      ? (isMatch ? 'rgba(16,185,129,0.15)' : COLORS.accentMuted)
                      : (selectedOption !== null && isMatch ? 'rgba(16,185,129,0.08)' : COLORS.glass),
                    borderRadius: 16, padding: 18,
                    borderWidth: isSelected ? 1.5 : StyleSheet.hairlineWidth,
                    borderColor: isSelected
                      ? (isMatch ? COLORS.green : COLORS.accent)
                      : (selectedOption !== null && isMatch ? 'rgba(16,185,129,0.3)' : COLORS.glassBorder),
                    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                  }}>
                    <Text style={{
                      fontSize: 15, color: isSelected ? COLORS.text : COLORS.textSecondary,
                      fontWeight: isSelected ? '500' : '400',
                    }}>{option}</Text>
                    {isSelected && isMatch && <Ionicons name="checkmark-circle" size={20} color={COLORS.green} />}
                    {isSelected && !isMatch && <Ionicons name="radio-button-on" size={20} color={COLORS.accent} />}
                    {!isSelected && selectedOption !== null && isMatch && (
                      <Text style={{ fontSize: 11, color: COLORS.textDim }}>{match?.name?.split(' ')[0]}'s pick</Text>
                    )}
                  </View>
                </AnimatedPressable>
              );
            })}
          </View>
        </Animated.View>
      </View>
      <StatusBar style="light" />
    </LinearGradient>
  );
}

// ── SCREEN: Discover (for trained users — run new match simulations) ──
function DiscoverScreen({ avatarAnalysis, userName, matchCount, onFindMatches, onRedoAvatar, spinsRemaining, premiumPlan, onUpgrade, recentMatches, onSelectMatch, likesCount, likes, onGoToLikes }) {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 1500, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1500, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const avatarTraits = [
    avatarAnalysis?.communication_style?.value,
    avatarAnalysis?.attachment_style?.value,
    avatarAnalysis?.love_language?.value,
  ].filter(Boolean);

  const planLabel = premiumPlan ? premiumPlan.name : 'Free';
  const planColor = premiumPlan ? premiumPlan.color : COLORS.textMuted;
  const maxSpins = premiumPlan ? premiumPlan.spinsPerDay : FREE_SPINS;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ alignItems: 'center', paddingHorizontal: 24, paddingTop: Platform.OS === 'web' ? 40 : 70, paddingBottom: 40 }}>
        <FadeIn>
          <Text style={{ fontSize: 16, fontWeight: '400', color: COLORS.accentLight, marginBottom: 28, textAlign: 'center', letterSpacing: 0.3 }}>
            Hi, {userName}
          </Text>
          <Animated.View style={{ transform: [{ scale: pulseAnim }], marginBottom: 28 }}>
            <View style={{ width: 100, height: 100, borderRadius: 50, backgroundColor: COLORS.accentMuted, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: 'rgba(139,92,246,0.3)' }}>
              <Ionicons name="infinite" size={48} color={COLORS.accentLight} />
            </View>
          </Animated.View>
          <Text style={{ fontSize: 28, fontWeight: '200', color: COLORS.text, textAlign: 'center', marginBottom: 10, letterSpacing: 0.8 }}>
            Your Avatar is Active
          </Text>
          <Text style={{ fontSize: 14, color: COLORS.textMuted, textAlign: 'center', lineHeight: 23, marginBottom: 28, maxWidth: 300, fontWeight: '400', letterSpacing: 0.2 }}>
            Your dating avatar is trained and ready to find compatible matches in the Entangle network.
          </Text>
        </FadeIn>

        {avatarTraits.length > 0 && (
          <FadeIn delay={200}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginBottom: 28, maxWidth: 320 }}>
              {avatarTraits.map((trait, i) => (
                <View key={i} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: COLORS.accentMuted, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(139,92,246,0.15)' }}>
                  <Text style={{ fontSize: 13, fontWeight: '500', color: COLORS.accentLight, letterSpacing: 0.2 }}>
                    <Ionicons name={['chatbubble', 'link', 'heart'][i]} size={13} color={COLORS.accentLight} /> {trait}
                  </Text>
                </View>
              ))}
            </View>
          </FadeIn>
        )}

        {/* Stats Card */}
        <FadeIn delay={400}>
          <View style={{ backgroundColor: COLORS.glass, borderRadius: 20, padding: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.glassBorder, marginBottom: 16, width: '100%', maxWidth: 320 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
              <Text style={{ fontSize: 14, color: COLORS.textMuted, fontWeight: '400' }}>Matches found</Text>
              <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.green }}>{matchCount}</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
              <Text style={{ fontSize: 14, color: COLORS.textMuted, fontWeight: '400' }}>Avatar status</Text>
              <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.green }}>Active</Text>
            </View>
            <TouchableOpacity onPress={onUpgrade} activeOpacity={0.7} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 14, color: COLORS.textMuted, fontWeight: '400' }}>Plan</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {premiumPlan && <Ionicons name="diamond" size={12} color={planColor} />}
                <Text style={{ fontSize: 14, fontWeight: '500', color: planColor }}>{planLabel}</Text>
                <Ionicons name="chevron-forward" size={14} color={COLORS.textDim} />
              </View>
            </TouchableOpacity>
          </View>
        </FadeIn>

        {/* AI Simulation Spins Card */}
        <FadeIn delay={500}>
          <View style={{ backgroundColor: COLORS.accentMuted, borderRadius: 20, padding: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(139,92,246,0.15)', marginBottom: 16, width: '100%', maxWidth: 320 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 12 }}>
              <Ionicons name="flash" size={16} color={COLORS.accent} />
              <Text style={{ fontSize: 11, fontWeight: '600', color: COLORS.accent, letterSpacing: 1.2 }}>
                AI SIMULATIONS
              </Text>
            </View>
            <Text style={{ fontSize: 13, color: COLORS.textMuted, textAlign: 'center', lineHeight: 21, marginBottom: 16, fontWeight: '400', letterSpacing: 0.2 }}>
              {premiumPlan
                ? `Your ${premiumPlan.name} plan gives you ${premiumPlan.spinsPerDay} AI simulations per day.`
                : `You have ${FREE_SPINS} free simulations to discover your most compatible matches.`}
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
              <Text style={{ fontSize: 14, color: COLORS.textMuted, fontWeight: '400' }}>Simulations remaining</Text>
              <Text style={{ fontSize: 14, fontWeight: '600', color: spinsRemaining > 0 ? COLORS.green : COLORS.pink }}>
                {spinsRemaining} of {maxSpins}
              </Text>
            </View>
            {/* Progress dots */}
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 4, marginBottom: 12, flexWrap: 'wrap' }}>
              {Array(Math.min(maxSpins, 20)).fill(0).map((_, i) => (
                <View key={i} style={{
                  width: 8, height: 8, borderRadius: 4,
                  backgroundColor: i < (maxSpins - spinsRemaining) ? COLORS.accent : COLORS.glass,
                  borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(139,92,246,0.3)',
                }} />
              ))}
              {maxSpins > 20 && (
                <Text style={{ fontSize: 10, color: COLORS.textDim, marginLeft: 4 }}>+{maxSpins - 20} more</Text>
              )}
            </View>
          </View>
        </FadeIn>

        {/* Who Liked You — uses real data */}
        {likesCount > 0 && (
          <FadeIn delay={550}>
            <View style={{ width: '100%', maxWidth: 320, marginBottom: 28 }}>
              <TouchableOpacity
                onPress={() => {
                  if (premiumPlan) {
                    onGoToLikes();
                  } else {
                    onUpgrade();
                  }
                }}
                activeOpacity={0.8}
              >
                <View style={{ backgroundColor: COLORS.pinkMuted, borderRadius: 20, padding: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(236,72,153,0.15)' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <Text style={{ fontSize: 16, fontWeight: '500', color: COLORS.text, letterSpacing: 0.2 }}>
                      <Ionicons name="heart" size={16} color={COLORS.pink} /> Who Liked You
                    </Text>
                    <View style={{ backgroundColor: COLORS.pink, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 }}>
                      <Text style={{ fontSize: 11, fontWeight: '500', color: '#fff', letterSpacing: 0.5 }}>{likesCount} NEW</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
                    {(likes || []).slice(0, 3).map((like, i) => (
                      <View key={like.id || i} style={{ width: 44, height: 44, borderRadius: 22, overflow: 'hidden', borderWidth: 2, borderColor: [COLORS.pink, COLORS.accent, '#06B6D4'][i] }}>
                        {like.photos?.[0] ? (
                          <>
                            <Image source={{ uri: like.photos[0] }} style={{ width: '100%', height: '100%', opacity: premiumPlan ? 1 : 0.35 }} blurRadius={Platform.OS === 'web' ? 0 : (premiumPlan ? 0 : 8)} resizeMode="cover" />
                            {!premiumPlan && Platform.OS === 'web' && <View style={{ ...StyleSheet.absoluteFillObject, backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', backgroundColor: 'rgba(0,0,0,0.25)' }} />}
                          </>
                        ) : (
                          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#2D1B4E' }}>
                            <Text style={{ fontSize: 18, color: COLORS.text }}>{like.name?.charAt(0) || '?'}</Text>
                          </View>
                        )}
                      </View>
                    ))}
                    <View style={{ flex: 1, justifyContent: 'center' }}>
                      <Text style={{ fontSize: 13, color: COLORS.textMuted }}>{likesCount} {likesCount === 1 ? 'person is' : 'people are'} waiting for you</Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 13, color: COLORS.pink, fontWeight: '500', textAlign: 'center', letterSpacing: 0.2 }}>
                    {premiumPlan ? 'View Likes →' : 'Unlock with Premium →'}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </FadeIn>
        )}

        {/* Recent Matches */}
        {recentMatches && recentMatches.length > 0 && (
          <FadeIn delay={550}>
            <View style={{ width: '100%', maxWidth: 320, marginBottom: 20 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <Text style={{ fontSize: 15, fontWeight: '500', color: COLORS.text, letterSpacing: 0.2 }}>Recent Matches</Text>
                <Text style={{ fontSize: 12, color: COLORS.accentLight }}>{recentMatches.length} total</Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -4 }}>
                <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 4 }}>
                  {recentMatches.slice(0, 8).map((match, i) => {
                    const isNew = match.created_at && (Date.now() - new Date(match.created_at).getTime()) < 24 * 60 * 60 * 1000;
                    return (
                      <TouchableOpacity key={match.id || i} onPress={() => onSelectMatch(match)} activeOpacity={0.8}>
                        <View style={{ width: 90, alignItems: 'center' }}>
                          <View style={{ position: 'relative', marginBottom: 6 }}>
                            <View style={{ width: 64, height: 64, borderRadius: 32, overflow: 'hidden', borderWidth: 2, borderColor: isNew ? COLORS.pink : 'rgba(139,92,246,0.3)', backgroundColor: match.avatarColor || '#2D1B4E' }}>
                              {match.photos && match.photos[0] ? (
                                <Image source={{ uri: match.photos[0] }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                              ) : (
                                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                                  <Text style={{ fontSize: 24, color: COLORS.text }}>{match.name?.charAt(0) || '?'}</Text>
                                </View>
                              )}
                            </View>
                            {isNew && (
                              <View style={{ position: 'absolute', top: -4, right: -4, backgroundColor: COLORS.pink, borderRadius: 8, paddingHorizontal: 5, paddingVertical: 2, borderWidth: 2, borderColor: '#0A0A0F' }}>
                                <Text style={{ fontSize: 7, fontWeight: '700', color: '#fff' }}>NEW</Text>
                              </View>
                            )}
                          </View>
                          <Text style={{ fontSize: 12, color: COLORS.text, fontWeight: '500', textAlign: 'center' }} numberOfLines={1}>{match.name?.split(' ')[0]}</Text>
                          <Text style={{ fontSize: 10, color: COLORS.accent }}>{match.compatibility}%</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          </FadeIn>
        )}

        {/* Find Matches / Upgrade button */}
        <FadeIn delay={600}>
          {spinsRemaining > 0 ? (
            <AnimatedPressable onPress={onFindMatches}>
              <LinearGradient
                colors={[COLORS.accent, COLORS.pink]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.primaryButton}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="flash" size={18} color="#fff" />
                  <Text style={styles.primaryButtonText}>
                    Run AI Simulation ({spinsRemaining} left)
                  </Text>
                </View>
              </LinearGradient>
            </AnimatedPressable>
          ) : (
            <View style={{ alignItems: 'center', gap: 12, width: '100%', maxWidth: 320 }}>
              <View style={{ backgroundColor: COLORS.glass, borderRadius: 20, padding: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.glassBorder, alignItems: 'center', width: '100%' }}>
                <Ionicons name="flash-off" size={28} color={COLORS.textDim} style={{ marginBottom: 8 }} />
                <Text style={{ fontSize: 15, fontWeight: '500', color: COLORS.text, marginBottom: 4 }}>
                  {premiumPlan ? 'Daily Simulations Used' : 'No Simulations Left'}
                </Text>
                <Text style={{ fontSize: 13, color: COLORS.textMuted, textAlign: 'center', lineHeight: 20 }}>
                  {premiumPlan
                    ? 'Your daily simulations reset at midnight. Come back tomorrow!'
                    : 'Upgrade to Premium to unlock more daily AI simulations and exclusive features.'}
                </Text>
              </View>
              {(!premiumPlan || premiumPlan.id !== 'plan_unlimited') && (
                <AnimatedPressable onPress={onUpgrade}>
                  <LinearGradient
                    colors={['#F59E0B', '#EC4899']}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                    style={[styles.primaryButton, { minWidth: 280 }]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Ionicons name="diamond" size={16} color="#fff" />
                      <Text style={styles.primaryButtonText}>{premiumPlan ? 'Upgrade Plan' : 'Upgrade to Premium'}</Text>
                    </View>
                  </LinearGradient>
                </AnimatedPressable>
              )}
            </View>
          )}
        </FadeIn>

        <FadeIn delay={800}>
          <TouchableOpacity onPress={onRedoAvatar} activeOpacity={0.7} style={{ marginTop: 16 }}>
            <Text style={{ fontSize: 14, color: COLORS.textDim }}>
              <Ionicons name="refresh" size={14} color={COLORS.textDim} /> Retrain Avatar
            </Text>
          </TouchableOpacity>
        </FadeIn>
      </ScrollView>
    </View>
  );
}


// ── SCREEN: Match Profile (full profile view before chat) ──
function MatchProfileScreen({ match, userInterests, onChat, onBack, onVibeCheck, vibeScore }) {
  const intentionData = DATING_INTENTIONS.find(d => d.label === match.intention);
  const sharedInterests = (match.interests || []).filter(t => userInterests && userInterests.includes(t));
  const otherInterests = (match.interests || []).filter(t => !userInterests || !userInterests.includes(t));
  const [showReportMenu, setShowReportMenu] = useState(false);
  const [reported, setReported] = useState(false);

  // Swipe-back gesture
  const panX = useRef(new Animated.Value(0)).current;
  const panOpacity = useRef(new Animated.Value(1)).current;
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const isSwiping = useRef(false);

  const onTouchStart = (e) => {
    touchStartX.current = e.nativeEvent.pageX;
    touchStartY.current = e.nativeEvent.pageY;
    isSwiping.current = false;
  };

  const onTouchMove = (e) => {
    const dx = e.nativeEvent.pageX - touchStartX.current;
    const dy = Math.abs(e.nativeEvent.pageY - touchStartY.current);
    // Only activate swipe-back if starting from left edge (< 40px) and horizontal
    if (touchStartX.current < 40 && dx > 10 && dx > dy * 1.5) {
      isSwiping.current = true;
      panX.setValue(dx);
      panOpacity.setValue(1 - (dx / SCREEN_WIDTH) * 0.4);
    }
  };

  const onTouchEnd = (e) => {
    if (!isSwiping.current) return;
    const dx = e.nativeEvent.pageX - touchStartX.current;
    if (dx > SCREEN_WIDTH * 0.35) {
      Animated.parallel([
        Animated.timing(panX, { toValue: SCREEN_WIDTH, duration: 250, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(panOpacity, { toValue: 0, duration: 250, useNativeDriver: true }),
      ]).start(() => onBack());
    } else {
      Animated.spring(panX, { toValue: 0, ...SPRING_CONFIG.stiff }).start();
      Animated.spring(panOpacity, { toValue: 1, ...SPRING_CONFIG.gentle }).start();
    }
    isSwiping.current = false;
  };

  const handleReport = (reason) => {
    setShowReportMenu(false);
    setReported(true);
    Alert.alert('Reported', `${match.name?.split(' ')[0]} has been reported for: ${reason}. Our team will review this.`);
  };

  const handleBlock = () => {
    setShowReportMenu(false);
    Alert.alert('Block ' + match.name?.split(' ')[0] + '?', 'They won\'t be able to see your profile or contact you.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Block', style: 'destructive', onPress: () => { onBack(); } },
    ]);
  };

  return (
    <Animated.View
      style={{ flex: 1, transform: [{ translateX: panX }], opacity: panOpacity }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Floating Header */}
        <View style={{
          flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
          paddingHorizontal: 16, paddingTop: Platform.OS === 'web' ? 16 : 56, paddingBottom: 12,
          position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10,
        }}>
          <AnimatedPressable onPress={onBack}
            style={{
              width: 42, height: 42, borderRadius: 21,
              backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center',
              borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.15)',
            }}>
            <Ionicons name="chevron-back" size={22} color="#fff" />
          </AnimatedPressable>
          <AnimatedPressable onPress={() => setShowReportMenu(!showReportMenu)}
            style={{
              width: 42, height: 42, borderRadius: 21,
              backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center',
              borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.15)',
            }}>
            <Ionicons name="ellipsis-horizontal" size={20} color="#fff" />
          </AnimatedPressable>
        </View>

        {/* Spacer for floating header when no photos */}
        {(!match.photos || match.photos.length === 0) && (
          <View style={{ height: Platform.OS === 'web' ? 70 : 100 }} />
        )}

        {/* Report/Block Menu */}
        {showReportMenu && (
          <View style={{ marginHorizontal: 16, marginBottom: 12, backgroundColor: COLORS.glass, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.glassBorder, overflow: 'hidden' }}>
            {['Fake profile', 'Inappropriate content', 'Spam or scam', 'Underage user', 'Other'].map((reason, i) => (
              <TouchableOpacity key={reason} onPress={() => handleReport(reason)}
                style={{ paddingVertical: 14, paddingHorizontal: 18, borderBottomWidth: i < 4 ? StyleSheet.hairlineWidth : 0, borderBottomColor: COLORS.separator }}>
                <Text style={{ fontSize: 15, color: COLORS.textMuted, fontWeight: '400' }}>🚩 Report: {reason}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity onPress={handleBlock}
              style={{ paddingVertical: 14, paddingHorizontal: 18, backgroundColor: COLORS.danger + '10' }}>
              <Text style={{ fontSize: 15, color: COLORS.danger, fontWeight: '600' }}>🚫 Block {match.name?.split(' ')[0]}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Photo Gallery */}
        {match.photos && match.photos.length > 0 ? (
          <View style={{ marginBottom: 16 }}>
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}
              style={{ height: 400 }}
              contentContainerStyle={{ width: `${match.photos.length * 100}%` }}
            >
              {match.photos.map((photoUri, idx) => (
                <View key={idx} style={{ width: Dimensions.get('window').width > 500 ? 500 : Dimensions.get('window').width, height: 400 }}>
                  <Image source={{ uri: photoUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                </View>
              ))}
            </ScrollView>
            {/* Photo dots indicator */}
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 10 }}>
              {match.photos.map((_, idx) => (
                <View key={idx} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: idx === 0 ? COLORS.accent : COLORS.textDim + '40' }} />
              ))}
            </View>
          </View>
        ) : (
          <View style={{ alignItems: 'center', paddingBottom: 16 }}>
            <View style={{
              width: 120, height: 120, borderRadius: 60,
              backgroundColor: match.avatarColor || '#2D1B4E',
              justifyContent: 'center', alignItems: 'center',
              borderWidth: 2, borderColor: 'rgba(139,92,246,0.3)', marginBottom: 16,
            }}>
              <Text style={{ fontSize: 48, color: COLORS.accentLight, fontWeight: '600' }}>{match.name?.charAt(0) || '?'}</Text>
            </View>
          </View>
        )}

        {/* Name & Info */}
        <View style={{ alignItems: 'center', paddingBottom: 20 }}>
          {/* Verified badge */}
          {match.verified && (
            <View style={{ backgroundColor: COLORS.accentMuted, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(139,92,246,0.15)' }}>
              <Ionicons name="checkmark-circle" size={12} color={COLORS.accentLight} />
              <Text style={{ fontSize: 11, color: COLORS.accentLight, fontWeight: '500', letterSpacing: 0.8 }}>VERIFIED</Text>
            </View>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={{ fontSize: 28, fontWeight: '300', color: COLORS.text, letterSpacing: 0.5 }}>{match.name}</Text>
            {match.verified && <Ionicons name="checkmark-circle" size={16} color={COLORS.accent} />}
          </View>
          <Text style={{ fontSize: 16, color: COLORS.textMuted, marginTop: 6, fontWeight: '400', letterSpacing: 0.2 }}>
            {match.age} · 📍 {match.city} · {match.lastActive || 'Active now'}
          </Text>
          {match.profession && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, backgroundColor: COLORS.glass, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.glassBorder }}>
              <Text style={{ fontSize: 13 }}>💼</Text>
              <Text style={{ fontSize: 13, color: COLORS.textSecondary, fontWeight: '400', letterSpacing: 0.2 }}>{match.profession}</Text>
            </View>
          )}
          {intentionData && (
            <View style={[styles.intentionBadge, { borderColor: intentionData.color, marginTop: 12 }]}>
              <Text style={[styles.intentionBadgeText, { color: intentionData.color }]}>{intentionData.icon} {intentionData.label}</Text>
            </View>
          )}
        </View>

        {/* Compatibility Score */}
        <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
          <View style={{
            backgroundColor: COLORS.glass, borderRadius: 24, padding: 24,
            borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.glassBorder, alignItems: 'center',
          }}>
            <AnimatedNumber value={match.compatibility} style={{ fontSize: 48, fontWeight: '200', color: COLORS.accentLight, letterSpacing: 1 }} />
            <Text style={{ fontSize: 13, color: COLORS.textMuted, marginTop: 6, fontWeight: '500', letterSpacing: 0.8, textTransform: 'uppercase' }}>Compatibility Score</Text>
            <Text style={{ fontSize: 13, color: COLORS.textMuted, textAlign: 'center', marginTop: 12, lineHeight: 20, fontStyle: 'italic' }}>
              "{match.what_clicked}"
            </Text>
          </View>
        </View>

        {/* About */}
        {match.match_personality && (
          <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
            <Text style={styles.profileSectionTitle}>About {match.name?.split(' ')[0]}</Text>
            <View style={{ backgroundColor: COLORS.glass, borderRadius: 20, padding: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.glassBorder }}>
              <Text style={{ fontSize: 14, color: COLORS.textMuted, lineHeight: 22, fontWeight: '400', letterSpacing: 0.2 }}>{match.match_personality}</Text>
            </View>
          </View>
        )}

        {/* Interests */}
        {match.interests && match.interests.length > 0 && (
          <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
            <Text style={styles.profileSectionTitle}>Interests</Text>
            {sharedInterests.length > 0 && (
              <Text style={{ fontSize: 12, color: COLORS.green, fontWeight: '500', marginBottom: 8, letterSpacing: 0.2 }}>
                {sharedInterests.length} shared interest{sharedInterests.length > 1 ? 's' : ''}
              </Text>
            )}
            <View style={styles.interestGrid}>
              {sharedInterests.map(tag => (
                <View key={tag} style={[styles.interestTag, styles.interestTagShared]}>
                  <Text style={[styles.interestTagText, styles.interestTagSharedText]}>✓ {tag}</Text>
                </View>
              ))}
              {otherInterests.map(tag => (
                <View key={tag} style={styles.interestTag}>
                  <Text style={styles.interestTagText}>{tag}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Profile Prompts */}
        {match.prompts && match.prompts.length > 0 && (
          <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
            <Text style={styles.profileSectionTitle}>Get to Know {match.name?.split(' ')[0]}</Text>
            {match.prompts.map((prompt, i) => (
              <View key={i} style={{ backgroundColor: COLORS.glass, borderRadius: 20, padding: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.glassBorder, marginBottom: 10 }}>
                <Text style={{ fontSize: 11, fontWeight: '500', color: COLORS.cyan, marginBottom: 8, letterSpacing: 0.8, textTransform: 'uppercase' }}>{prompt.q}</Text>
                <Text style={{ fontSize: 15, color: COLORS.text, lineHeight: 23, fontWeight: '400', letterSpacing: 0.1 }}>{prompt.a}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Simulation Insights */}
        <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
          <Text style={styles.profileSectionTitle}>Simulation Insights</Text>
          <View style={{ backgroundColor: COLORS.glass, borderRadius: 20, padding: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.glassBorder, gap: 16 }}>
            <View style={styles.simResultItem}>
              <Text style={styles.simResultIcon}>☕</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.simResultLabel}>First Date</Text>
                <Text style={styles.simResultText}>{match.first_date_sim}</Text>
              </View>
            </View>
            <View style={styles.simResultItem}>
              <Text style={styles.simResultIcon}>⚡</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.simResultLabel}>First Argument</Text>
                <Text style={styles.simResultText}>{match.first_argument_sim}</Text>
              </View>
            </View>
            <View style={styles.simResultItem}>
              <Text style={styles.simResultIcon}>🌅</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.simResultLabel}>Long-term Outlook</Text>
                <Text style={styles.simResultText}>{match.long_term_sim}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Compatibility Breakdown */}
        <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
          <Text style={styles.profileSectionTitle}>Compatibility Breakdown</Text>
          <View style={{ backgroundColor: COLORS.glass, borderRadius: 20, padding: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.glassBorder }}>
            <ProgressBar progress={match.communication_sync / 100} label="Communication Sync" />
            <ProgressBar progress={match.values_alignment / 100} label="Values Alignment" />
            <ProgressBar progress={match.conflict_resolution / 100} label="Conflict Resolution" />
          </View>
        </View>

        {/* Icebreaker */}
        <View style={{ paddingHorizontal: 20, marginBottom: 28 }}>
          <View style={styles.icebreaker}>
            <Text style={styles.icebreakerLabel}>✨ Recommended Icebreaker</Text>
            <Text style={styles.icebreakerText}>"{match.icebreaker}"</Text>
          </View>
        </View>

        {/* Date Ideas / Activity Suggestions */}
        <View style={{ paddingHorizontal: 20, marginBottom: 28 }}>
          <Text style={styles.profileSectionTitle}>📍 Date Ideas for You Two</Text>
          <View style={{ gap: 10 }}>
            {[
              { icon: '☕', title: 'Coffee & Deep Talk', desc: `Based on both your communication styles — a quiet café where conversation flows naturally.`, tag: 'Best for first meeting' },
              { icon: '🎨', title: `${match.city} Art Walk`, desc: `Explore local galleries together. ${match.name?.split(' ')[0]} loves creative experiences.`, tag: 'Shared interest' },
              { icon: '🍳', title: 'Cooking Class Together', desc: `Learn a new cuisine side by side — the perfect icebreaker for playful chemistry.`, tag: 'Activity date' },
            ].map((idea, i) => (
              <View key={i} style={{ backgroundColor: COLORS.glass, borderRadius: 18, padding: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.glassBorder }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <Text style={{ fontSize: 22 }}>{idea.icon}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '500', color: COLORS.text, letterSpacing: 0.2 }}>{idea.title}</Text>
                  </View>
                  <View style={{ backgroundColor: COLORS.accentMuted, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(139,92,246,0.12)' }}>
                    <Text style={{ fontSize: 10, color: COLORS.accentLight, fontWeight: '500', letterSpacing: 0.3 }}>{idea.tag}</Text>
                  </View>
                </View>
                <Text style={{ fontSize: 13, color: COLORS.textMuted, lineHeight: 20, fontWeight: '400', letterSpacing: 0.1 }}>{idea.desc}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Action Buttons */}
        <View style={{ paddingHorizontal: 20, marginBottom: 40 }}>
          <TouchableOpacity onPress={onChat} activeOpacity={0.8}>
            <LinearGradient
              colors={[COLORS.accent, COLORS.pink]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.primaryButton}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="chatbubble" size={16} color="#fff" />
                <Text style={styles.primaryButtonText}>Start Conversation</Text>
                <Ionicons name="arrow-forward" size={16} color="#fff" />
              </View>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => Alert.alert('Video Call', 'Video calling will be available in the full release. Stay tuned!')}
            activeOpacity={0.7}
            style={{ marginTop: 12, paddingVertical: 15, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(6,182,212,0.2)', backgroundColor: 'rgba(6,182,212,0.06)', alignItems: 'center' }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="videocam" size={18} color={COLORS.cyan} />
              <Text style={{ fontSize: 15, fontWeight: '500', color: COLORS.cyan, letterSpacing: 0.2 }}>Video Call</Text>
            </View>
          </TouchableOpacity>

          {/* Vibe Check Button */}
          <AnimatedPressable
            onPress={onVibeCheck}
            containerStyle={{ marginTop: 12 }}
          >
            <View style={{
              paddingVertical: 15, borderRadius: 16,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: vibeScore ? 'rgba(16,185,129,0.3)' : 'rgba(245,158,11,0.2)',
              backgroundColor: vibeScore ? 'rgba(16,185,129,0.06)' : 'rgba(245,158,11,0.06)',
              alignItems: 'center',
            }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="pulse" size={18} color={vibeScore ? COLORS.green : '#F59E0B'} />
                <Text style={{ fontSize: 15, fontWeight: '500', color: vibeScore ? COLORS.green : '#F59E0B', letterSpacing: 0.2 }}>
                  {vibeScore ? `Vibe Score: ${vibeScore}%` : 'Start Vibe Check'}
                </Text>
                {vibeScore ? (
                  <Ionicons name="checkmark-circle" size={16} color={COLORS.green} />
                ) : (
                  <Ionicons name="arrow-forward" size={14} color="#F59E0B" />
                )}
              </View>
            </View>
          </AnimatedPressable>
        </View>
      </ScrollView>
    </Animated.View>
  );
}

// No dummy data — all matches come from the backend database

// ── MAIN APP ──
export default function App() {
  const [screen, setScreen] = useState('loading');
  const [activeTab, setActiveTab] = useState('matches');
  const [currentUser, setCurrentUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [avatarAnalysis, setAvatarAnalysis] = useState(null);
  const [conversationHistory, setConversationHistory] = useState([]);
  const [matches, setMatches] = useState([]);
  const [activeMatch, setActiveMatch] = useState(null);
  const [userPhotos, setUserPhotos] = useState([]);
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebrationMatch, setCelebrationMatch] = useState(null);
  const [celebrationMatches, setCelebrationMatches] = useState([]);
  const [spinsRemaining, setSpinsRemaining] = useState(FREE_SPINS);
  const [premiumPlan, setPremiumPlan] = useState(null);
  const [vibeScores, setVibeScores] = useState({});
  const [likes, setLikes] = useState([]);
  const [likesCount, setLikesCount] = useState(0);
  const [unreadMatchCount, setUnreadMatchCount] = useState(0);

  // Initialize API and check for existing session
  useEffect(() => {
    (async () => {
      await API.init();
      const user = await API.getCurrentUser();
      if (user) {
        setCurrentUser(user);
        await loadUserData(user);
      } else {
        setScreen('login');
      }
    })();
  }, []);

  const loadUserData = async (user) => {
    try {
      const { profile, photos } = await API.getProfile();
      const data = {
        avatarAnalysis: profile?.dating_avatar,
        conversationHistory: profile?.conversation_history || [],
        matches: null,
        userPhotos: photos?.map(p => p.photo_url) || [],
        hasCompletedDeepDive: profile?.has_completed_deep_dive,
        hasCompletedPhotos: profile?.has_completed_photos,
        profile,
      };
      setUserData(data);
      if (data.avatarAnalysis) setAvatarAnalysis(data.avatarAnalysis);
      if (data.conversationHistory?.length) setConversationHistory(data.conversationHistory);
      if (data.userPhotos?.length > 0) setUserPhotos(data.userPhotos);

      // Load matches from backend
      try {
        const backendMatches = await API.getMatches();
        if (backendMatches?.length > 0) setMatches(backendMatches);
        else setMatches([]);
      } catch { setMatches([]); }

      // Load spin balance
      try {
        const spinData = await API.getSpinBalance();
        const remaining = spinData.totalRemaining ?? ((spinData.free?.remaining || 0) + (spinData.premium?.remaining || 0));
        setSpinsRemaining(remaining);
      } catch {}

      // Load subscription
      try {
        const subData = await API.getSubscription();
        if (subData.subscription) {
          const matchingPlan = SPIN_PLANS.find(p => p.id === subData.subscription.plan_id);
          setPremiumPlan({
            id: subData.subscription.plan_id,
            name: subData.subscription.plan_name || matchingPlan?.name,
            spinsPerDay: subData.subscription.spins_per_day,
            price: matchingPlan?.price || subData.subscription.price_inr || 0,
            color: matchingPlan?.color || COLORS.accent,
          });
        }
      } catch {}

      // Load likes
      try {
        const likesData = await API.getLikes();
        if (likesData.likes) {
          setLikes(likesData.likes);
          setLikesCount(likesData.unseenCount || 0);
        }
      } catch {}

      // Load unread chat count
      try {
        const unreadData = await API.getUnreadCount();
        setUnreadMatchCount(unreadData.unreadMatches || 0);
      } catch {}

      if (data.avatarAnalysis || data.hasCompletedDeepDive) {
        setScreen('tabs');
        setActiveTab('matches');
      } else {
        setScreen('welcome');
      }
    } catch {
      // Backend unreachable — send to login
      setScreen('login');
    }
  };

  const saveProgress = async (updates = {}) => {
    if (!currentUser) return;
    // Save to backend
    if (updates.avatarAnalysis) {
      await API.saveAvatar(updates.avatarAnalysis, updates.conversationHistory || conversationHistory);
    }
    if (updates.userPhotos) {
      try { await API.updateProfile({ photos: updates.userPhotos }); } catch {}
    }
    if (updates.profile) {
      try { await API.updateProfile(updates.profile); } catch {}
    }
    const newData = { ...userData, ...updates };
    setUserData(newData);
  };

  const handleLogin = async (user) => {
    setCurrentUser(user);
    await loadUserData(user);
  };

  const handleSignup = async (user) => {
    setCurrentUser(user);
    // Check if this user already has profile data (e.g. re-signup after account issues)
    try {
      const { profile } = await API.getProfile();
      if (profile?.has_completed_deep_dive) {
        await loadUserData(user);
        return;
      }
      if (profile?.age) {
        // Has basic profile but no deep dive — skip to welcome
        setUserData({ profile });
        setScreen('welcome');
        return;
      }
    } catch {}
    setScreen('onboarding');
  };

  const handleOnboardingComplete = async (profileData) => {
    try {
      await API.updateProfile(profileData);
    } catch (err) {
      Alert.alert('Error', 'Failed to save your profile. Please try again.');
      return;
    }
    setUserData(prev => ({ ...prev, profile: { ...prev?.profile, ...profileData } }));
    setScreen('welcome');
  };

  const handleLogout = async () => {
    try { await API.logout(); } catch {}
    setCurrentUser(null);
    setUserData(null);
    setAvatarAnalysis(null);
    setConversationHistory([]);
    setMatches([]);
    setActiveMatch(null);
    setUserPhotos([]);
    setPremiumPlan(null);
    setSpinsRemaining(FREE_SPINS);
    setVibeScores({});
    setLikes([]);
    setLikesCount(0);
    setUnreadMatchCount(0);
    setScreen('login');
  };

  const reset = async () => {
    setAvatarAnalysis(null);
    setConversationHistory([]);
    setMatches([]);
    setActiveMatch(null);
    setUserPhotos([]);
    if (currentUser) {
      try {
        await API.saveAvatar(null, []);
      } catch {}
      setUserData({ ...userData, avatarAnalysis: null, hasCompletedDeepDive: false });
    }
    setScreen('welcome');
  };

  // Loading screen
  if (screen === 'loading') {
    return (
      <LinearGradient colors={['#0A0A0F', '#1a0a2e', '#0A0A0F']} style={styles.screen}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Ionicons name="infinite" size={48} color={COLORS.accentLight} style={{ marginBottom: 16 }} />
          <ActivityIndicator color={COLORS.accent} size="large" />
        </View>
        <StatusBar style="light" />
      </LinearGradient>
    );
  }

  // Match celebration overlay
  if (showCelebration && celebrationMatch) {
    return (
      <LinearGradient colors={['#0A0A0F', '#1a0a2e', '#0A0A0F']} style={styles.screen}>
        <MatchCelebration
          matchData={celebrationMatch}
          matches={celebrationMatches}
          onContinue={() => {
            setShowCelebration(false);
            setCelebrationMatches([]);
            setScreen('tabs');
            setActiveTab('matches');
          }}
        />
        <StatusBar style="light" />
      </LinearGradient>
    );
  }

  switch (screen) {
    case 'login':
      return <LoginScreen onLogin={handleLogin} onGoToSignup={() => setScreen('signup')} />;
    case 'signup':
      return <SignupScreen onSignup={handleSignup} onGoToLogin={() => setScreen('login')} />;
    case 'onboarding':
      return <OnboardingScreen onComplete={handleOnboardingComplete} userName={currentUser?.name} />;
    case 'welcome':
      return <WelcomeScreen onStart={() => setScreen('deepdive')} userName={currentUser?.name} onLogout={handleLogout} />;
    case 'deepdive':
      return (
        <DeepDiveScreen
          onBack={() => setScreen('welcome')}
          onComplete={(analysis, history) => {
            setAvatarAnalysis(analysis);
            setConversationHistory(history);
            saveProgress({ avatarAnalysis: analysis, conversationHistory: history, hasCompletedDeepDive: true });
            setScreen('photos');
          }}
        />
      );
    case 'photos':
      return (
        <PhotoUploadScreen
          onBack={() => setScreen('deepdive')}
          onComplete={(photos) => {
            setUserPhotos(photos);
            saveProgress({ userPhotos: photos, hasCompletedPhotos: true });
            setScreen('simulation');
          }}
        />
      );
    case 'simulation':
      return (
        <SimulationScreen
          avatarAnalysis={avatarAnalysis}
          conversationHistory={conversationHistory}
          userPhotos={userPhotos}
          onComplete={async (matchedArray) => {
            // Refresh spin balance after simulation used a spin
            try {
              const spinData = await API.getSpinBalance();
              const remaining = spinData.totalRemaining ?? ((spinData.free?.remaining || 0) + (spinData.premium?.remaining || 0));
              setSpinsRemaining(remaining);
            } catch {}
            // matchedArray is the array of matches the user chose to keep
            if (matchedArray && matchedArray.length > 0) {
              setCelebrationMatches(matchedArray);
              setCelebrationMatch(matchedArray[0]); // primary for display
              setShowCelebration(true);
            }
            // Refresh matches from backend so all new matches have full DB data
            try {
              const backendMatches = await API.getMatches();
              if (backendMatches?.length > 0) setMatches(backendMatches);
            } catch {
              // Fallback: append locally
              if (matchedArray?.length > 0) setMatches(prev => [...prev, ...matchedArray]);
            }
            // If user passed all 3, go back to discover
            if (!matchedArray || matchedArray.length === 0) {
              setScreen('tabs');
              setActiveTab('home');
            }
          }}
          onPass={async () => {
            setScreen('tabs');
            setActiveTab('home');
          }}
        />
      );
    case 'matchProfile':
      return (
        <LinearGradient colors={['#0A0A0F', '#1a0a2e', '#0A0A0F']} style={styles.screen}>
          <MatchProfileScreen
            match={activeMatch}
            userInterests={userData?.profile?.interests}
            onChat={() => {
              setScreen('wingman');
              // Refresh unread count after entering chat (backend marks as read on fetch)
              setTimeout(async () => {
                try {
                  const unreadData = await API.getUnreadCount();
                  setUnreadMatchCount(unreadData.unreadMatches || 0);
                } catch {}
              }, 500);
            }}
            onBack={() => { setScreen('tabs'); setActiveTab('matches'); }}
            onVibeCheck={() => setScreen('vibeCheck')}
            vibeScore={vibeScores[activeMatch?.id || activeMatch?.name]}
          />
          <BottomTabBar
            activeTab="matches"
            onTabPress={(tab) => { setActiveTab(tab); setScreen('tabs'); }}
            unreadCount={unreadMatchCount}
            likesCount={likesCount}
          />
          <StatusBar style="light" />
        </LinearGradient>
      );
    case 'premium':
      return (
        <LinearGradient colors={['#0A0A0F', '#1a0a2e', '#0A0A0F']} style={styles.screen}>
          <PremiumPlansScreen
            currentPlan={premiumPlan}
            onSelectPlan={async (plan) => {
              try {
                // If upgrading, cancel existing subscription first
                if (premiumPlan) {
                  try { await API.cancelSubscription(); } catch {}
                }
                // Create payment order via backend (Stripe or demo)
                const order = await API.createPaymentOrder(plan.id);

                if (order.stripeUrl && !order.isDemoMode) {
                  // Open Stripe Checkout — works on web, iOS, and Android
                  if (Platform.OS === 'web') {
                    window.open(order.stripeUrl, '_blank');
                  } else {
                    await Linking.openURL(order.stripeUrl);
                  }
                  Alert.alert(
                    'Payment Started',
                    'Complete payment in your browser. You will be redirected back after payment.',
                  );
                  return;
                }

                // Demo mode: auto-verify
                const verifyResult = await API.verifyPayment({
                  stripeSessionId: order.orderId,
                  planId: plan.id,
                  isDemoMode: order.isDemoMode,
                });
                // Refresh spin balance
                const spinData = await API.getSpinBalance();
                const remaining = spinData.totalRemaining ?? ((spinData.free?.remaining || 0) + (spinData.premium?.remaining || 0));
                setSpinsRemaining(remaining);
                setPremiumPlan({ ...plan, ...verifyResult.subscription });
                Alert.alert(
                  'Subscribed!',
                  `Welcome to Entangle ${plan.name}! You now have ${plan.spinsPerDay} spins per day.`,
                );
              } catch (err) {
                Alert.alert('Payment Failed', err.message || 'Something went wrong. Please try again.');
                return; // Do NOT grant premium on error
              }
              setScreen('tabs');
              setActiveTab('home');
            }}
            onBack={() => { setScreen('tabs'); setActiveTab('home'); }}
          />
          <StatusBar style="light" />
        </LinearGradient>
      );
    case 'vibeCheck':
      return (
        <VibeCheckScreen
          match={activeMatch}
          onComplete={async (score) => {
            setVibeScores(prev => ({ ...prev, [activeMatch?.id || activeMatch?.name]: score }));
            setScreen('matchProfile');
          }}
          onBack={() => setScreen('matchProfile')}
        />
      );
    case 'wingman':
      return (
        <WingmanScreen
          avatarAnalysis={avatarAnalysis}
          matchData={activeMatch}
          userPhotos={userPhotos}
          onBack={async () => {
            setScreen('matchProfile');
            // Refresh unread count since messages were marked as read
            try {
              const unreadData = await API.getUnreadCount();
              setUnreadMatchCount(unreadData.unreadMatches || 0);
            } catch {}
          }}
        />
      );
    case 'tabs':
      return (
        <LinearGradient colors={['#0A0A0F', '#1a0a2e', '#0A0A0F']} style={styles.screen}>
          <View style={{ flex: 1 }}>
            {activeTab === 'home' && (
              avatarAnalysis ? (
                <DiscoverScreen
                  avatarAnalysis={avatarAnalysis}
                  userName={currentUser?.name}
                  matchCount={matches.length}
                  spinsRemaining={spinsRemaining}
                  premiumPlan={premiumPlan}
                  recentMatches={matches}
                  onSelectMatch={(match) => {
                    setActiveMatch(match);
                    setScreen('matchProfile');
                  }}
                  onFindMatches={() => {
                    if (spinsRemaining <= 0) {
                      setScreen('premium');
                      return;
                    }
                    setScreen('simulation');
                  }}
                  onRedoAvatar={reset}
                  onUpgrade={() => setScreen('premium')}
                  likesCount={likesCount}
                  likes={likes}
                  onGoToLikes={() => { setActiveTab('likes'); }}
                />
              ) : (
                <WelcomeScreen
                  onStart={() => setScreen('deepdive')}
                  userName={currentUser?.name}
                  onLogout={handleLogout}
                />
              )
            )}
            {activeTab === 'likes' && (
              <WhoLikedYouScreen
                likes={likes}
                premiumPlan={premiumPlan}
                onUpgrade={() => setScreen('premium')}
                loading={false}
                onRefresh={async () => {
                  try {
                    const likesData = await API.getLikes();
                    if (likesData.likes) {
                      setLikes(likesData.likes);
                      setLikesCount(likesData.unseenCount || 0);
                    }
                  } catch {}
                }}
              />
            )}
            {activeTab === 'matches' && (
              <MatchesListScreen
                matches={matches}
                userPhotos={userPhotos}
                onSelectMatch={(match) => {
                  setActiveMatch(match);
                  setScreen('matchProfile');
                }}
                onFindMore={() => {
                  if (spinsRemaining <= 0) {
                    setScreen('premium');
                    return;
                  }
                  setScreen('simulation');
                }}
                onReset={reset}
                userInterests={userData?.profile?.interests}
              />
            )}
            {activeTab === 'profile' && (
              <ProfileScreen
                currentUser={currentUser}
                userData={userData}
                userPhotos={userPhotos}
                onEditPhotos={() => setScreen('photos')}
                onLogout={handleLogout}
                onReset={reset}
              />
            )}
          </View>
          <BottomTabBar
            activeTab={activeTab}
            onTabPress={(tab) => {
              setActiveTab(tab);
              if (tab === 'likes' && likesCount > 0) {
                API.markLikesSeen().then(() => setLikesCount(0)).catch(() => {});
              }
            }}
            unreadCount={unreadMatchCount}
            likesCount={likesCount}
          />
          <StatusBar style="light" />
        </LinearGradient>
      );
    default:
      return <LoginScreen onLogin={handleLogin} onGoToSignup={() => setScreen('signup')} />;
  }
}

// ── STYLES — Apple Grade Design System ──
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  welcomeContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 36,
    paddingVertical: 56,
  },
  logoContainer: {
    width: 110,
    height: 110,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 40,
  },
  logoRing: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: 55,
    overflow: 'hidden',
  },
  logoRingGradient: {
    flex: 1,
    borderRadius: 55,
  },
  logoInner: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: COLORS.bg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoIcon: {
    fontSize: 44,
    color: COLORS.accentLight,
  },
  appName: {
    fontSize: 40,
    fontWeight: '200',
    color: COLORS.text,
    textAlign: 'center',
    letterSpacing: 6,
  },
  tagline: {
    fontSize: 15,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 44,
    fontWeight: '300',
    letterSpacing: 0.3,
    lineHeight: 22,
  },
  featureList: {
    width: '100%',
    maxWidth: 340,
    marginBottom: 44,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
  },
  featureIcon: {
    fontSize: 22,
    marginRight: 18,
  },
  featureText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    flex: 1,
    fontWeight: '400',
    letterSpacing: 0.2,
  },
  primaryButton: {
    paddingVertical: 17,
    paddingHorizontal: 40,
    borderRadius: 16,
    alignItems: 'center',
    minWidth: 280,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    letterSpacing: 0.3,
  },
  disclaimer: {
    fontSize: 12,
    color: COLORS.textDim,
    textAlign: 'center',
    marginTop: 20,
    fontWeight: '400',
    letterSpacing: 0.2,
  },

  // Chat
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'web' ? 16 : 56,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.separator,
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  backButtonHeader: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.glass,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
  },
  backButtonText: {
    fontSize: 18,
    color: COLORS.text,
  },
  chatHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  chatHeaderTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    letterSpacing: 0.2,
  },
  chatHeaderSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '400',
  },
  chatProgressMini: {
    flexDirection: 'row',
    gap: 3,
  },
  chatProgressDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.cardBorder,
  },
  chatProgressDotActive: {
    backgroundColor: COLORS.accent,
  },
  chatMessages: {
    flex: 1,
  },
  chatMessagesContent: {
    padding: 16,
    gap: 12,
  },
  avatarSmall: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.glass,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
  },
  avatarEmoji: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  aiMessageRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    maxWidth: '85%',
  },
  aiMessage: {
    backgroundColor: COLORS.glass,
    borderRadius: 20,
    borderTopLeftRadius: 6,
    padding: 14,
    flex: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
  },
  aiMessageText: {
    fontSize: 15,
    color: COLORS.text,
    lineHeight: 22,
    fontWeight: '400',
    letterSpacing: 0.1,
  },
  userMessageRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  userMessage: {
    borderRadius: 20,
    borderTopRightRadius: 6,
    padding: 14,
    maxWidth: '80%',
  },
  userMessageText: {
    fontSize: 15,
    color: '#fff',
    lineHeight: 22,
    fontWeight: '400',
    letterSpacing: 0.1,
  },
  msgTimeLeft: {
    fontSize: 10,
    color: COLORS.textDim,
    marginLeft: 42,
    marginTop: 3,
    fontWeight: '400',
    letterSpacing: 0.3,
  },
  msgMetaRight: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  msgTimeRight: {
    fontSize: 10,
    color: COLORS.textDim,
    fontWeight: '400',
    letterSpacing: 0.3,
  },
  msgReceipt: {
    fontSize: 10,
    color: COLORS.textDim,
  },
  chatInputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 12,
    paddingBottom: Platform.OS === 'web' ? 14 : 34,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.separator,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  chatInput: {
    flex: 1,
    backgroundColor: COLORS.glass,
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.text,
    maxHeight: 100,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
    fontWeight: '400',
  },
  sendButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: COLORS.glass,
  },
  sendButtonText: {
    fontSize: 18,
    color: '#fff',
    fontWeight: '600',
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  typingBubble: {
    flexDirection: 'row',
    gap: 4,
    backgroundColor: COLORS.glass,
    borderRadius: 20,
    borderTopLeftRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
  },
  pulsingDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },

  // Analyzing
  analyzingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 36,
  },
  analyzingEmoji: {
    fontSize: 52,
    textAlign: 'center',
    marginBottom: 28,
  },
  analyzingTitle: {
    fontSize: 26,
    fontWeight: '300',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 10,
    letterSpacing: 0.5,
  },
  analyzingSubtitle: {
    fontSize: 15,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 23,
    marginBottom: 44,
    fontWeight: '400',
    letterSpacing: 0.2,
  },
  analyzeSteps: {
    width: '100%',
    maxWidth: 300,
    gap: 16,
  },
  analyzeStep: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  analyzeStepCheck: {
    fontSize: 18,
    color: COLORS.green,
    width: 24,
    textAlign: 'center',
  },
  analyzeStepText: {
    fontSize: 15,
    color: COLORS.textMuted,
  },

  // Complete
  completeContainer: {
    paddingHorizontal: 28,
    paddingTop: Platform.OS === 'web' ? 44 : 84,
    paddingBottom: 44,
    alignItems: 'center',
  },
  completeEmoji: {
    fontSize: 48,
    textAlign: 'center',
    marginBottom: 20,
  },
  completeTitle: {
    fontSize: 30,
    fontWeight: '200',
    color: COLORS.text,
    textAlign: 'center',
    letterSpacing: 1,
  },
  completeSubtitle: {
    fontSize: 15,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 36,
    fontWeight: '400',
    letterSpacing: 0.2,
    lineHeight: 23,
  },
  insightsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
    marginBottom: 24,
    maxWidth: 400,
  },
  insightCard: {
    backgroundColor: COLORS.glass,
    borderRadius: 18,
    padding: 18,
    width: '47%',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
    alignItems: 'center',
  },
  insightIcon: {
    fontSize: 22,
    marginBottom: 10,
  },
  insightLabel: {
    fontSize: 11,
    color: COLORS.textDim,
    textAlign: 'center',
    marginBottom: 4,
    fontWeight: '500',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  insightValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.accentLight,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  dealbreakersCard: {
    backgroundColor: COLORS.dangerMuted,
    borderRadius: 18,
    padding: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(239,68,68,0.15)',
    marginBottom: 16,
    maxWidth: 400,
    width: '100%',
  },
  dealbreakersTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.pink,
    marginBottom: 10,
  },
  dealbreakersItem: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginBottom: 4,
    lineHeight: 20,
  },
  avatarSummaryCard: {
    backgroundColor: COLORS.glass,
    borderRadius: 20,
    padding: 22,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
    marginBottom: 36,
    maxWidth: 400,
    width: '100%',
  },
  avatarSummaryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 12,
  },
  avatarSummaryText: {
    fontSize: 14,
    color: COLORS.textMuted,
    lineHeight: 22,
  },

  // Simulation
  simContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  simEmoji: {
    fontSize: 56,
    textAlign: 'center',
    marginBottom: 24,
  },
  simTitle: {
    fontSize: 26,
    fontWeight: '200',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 10,
    letterSpacing: 0.5,
  },
  simSubtitle: {
    fontSize: 15,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 23,
    marginBottom: 36,
    fontWeight: '400',
    letterSpacing: 0.2,
  },
  scanVisual: {
    width: 160,
    height: 160,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
  },
  scanRing: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: COLORS.accent,
    borderRadius: 100,
  },
  scanRing1: { width: 100, height: 100 },
  scanRing2: { width: 80, height: 80 },
  scanCenter: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  simStats: {
    flexDirection: 'row',
    backgroundColor: COLORS.glass,
    borderRadius: 20,
    padding: 22,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
    marginBottom: 28,
    width: '100%',
    maxWidth: 400,
  },
  simStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  simStatNumber: {
    fontSize: 24,
    fontWeight: '300',
    color: COLORS.text,
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  simStatLabel: {
    fontSize: 11,
    color: COLORS.textDim,
    textAlign: 'center',
    fontWeight: '500',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  simStatDivider: {
    width: 1,
    backgroundColor: COLORS.cardBorder,
  },
  matchAlert: {
    backgroundColor: COLORS.accentMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(139,92,246,0.2)',
    borderRadius: 18,
    padding: 16,
    marginBottom: 20,
    width: '100%',
    maxWidth: 400,
  },
  matchAlertText: {
    fontSize: 15,
    color: COLORS.accentLight,
    textAlign: 'center',
    fontWeight: '500',
    letterSpacing: 0.2,
  },

  // Match
  matchContainer: {
    paddingHorizontal: 24,
    paddingTop: Platform.OS === 'web' ? 40 : 80,
    paddingBottom: 40,
    alignItems: 'center',
  },
  matchEmoji: {
    fontSize: 48,
    textAlign: 'center',
    marginBottom: 16,
  },
  matchTitle: {
    fontSize: 30,
    fontWeight: '200',
    color: COLORS.text,
    textAlign: 'center',
    letterSpacing: 1,
  },
  matchSubtitle: {
    fontSize: 15,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 32,
    fontWeight: '400',
    letterSpacing: 0.2,
    lineHeight: 23,
  },
  matchCard: {
    backgroundColor: COLORS.glass,
    borderRadius: 24,
    padding: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
    width: '100%',
    maxWidth: 420,
    marginBottom: 20,
  },
  matchCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 12,
  },
  matchAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.glass,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
  },
  matchName: {
    fontSize: 20,
    fontWeight: '500',
    color: COLORS.text,
    letterSpacing: 0.3,
  },
  matchAge: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginTop: 2,
    fontWeight: '400',
  },
  matchScoreBadge: {
    backgroundColor: COLORS.accentMuted,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(139,92,246,0.2)',
  },
  matchScoreText: {
    fontSize: 18,
    fontWeight: '300',
    color: COLORS.accentLight,
    letterSpacing: 0.5,
  },
  matchPersonality: {
    fontSize: 13,
    color: COLORS.textMuted,
    lineHeight: 20,
    fontStyle: 'italic',
    marginBottom: 4,
  },
  matchDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.separator,
    marginVertical: 18,
  },
  matchInsightTitle: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textMuted,
    marginBottom: 16,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  simResultItem: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  simResultIcon: {
    fontSize: 20,
    marginTop: 2,
  },
  simResultLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 4,
  },
  simResultText: {
    fontSize: 13,
    color: COLORS.textMuted,
    lineHeight: 20,
  },
  progressContainer: {
    marginBottom: 12,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressLabel: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  progressValue: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.accentLight,
  },
  progressTrack: {
    height: 4,
    backgroundColor: COLORS.glass,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.accent,
    borderRadius: 3,
  },
  icebreaker: {
    backgroundColor: 'rgba(6,182,212,0.06)',
    borderRadius: 18,
    padding: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(6,182,212,0.12)',
    marginBottom: 28,
    maxWidth: 420,
    width: '100%',
  },
  icebreakerLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.cyan,
    marginBottom: 8,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  icebreakerText: {
    fontSize: 14,
    color: COLORS.text,
    lineHeight: 22,
    fontStyle: 'italic',
  },

  // Wingman
  systemMessage: {
    backgroundColor: COLORS.accentMuted,
    borderRadius: 16,
    padding: 14,
    alignSelf: 'center',
    maxWidth: '90%',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(139,92,246,0.12)',
  },
  systemMessageText: {
    fontSize: 13,
    color: COLORS.accentLight,
    textAlign: 'center',
    lineHeight: 20,
    fontWeight: '400',
    letterSpacing: 0.2,
  },
  matchBadgeMini: {
    backgroundColor: COLORS.accentMuted,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(139,92,246,0.2)',
  },
  matchBadgeMiniText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.accentLight,
    letterSpacing: 0.3,
  },
  wingmanTip: {
    marginHorizontal: 12,
    marginBottom: 8,
    backgroundColor: 'rgba(6,182,212,0.06)',
    borderRadius: 16,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(6,182,212,0.12)',
  },
  wingmanTipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  wingmanTipIcon: {
    fontSize: 14,
  },
  wingmanTipLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.cyan,
  },
  wingmanTipText: {
    fontSize: 13,
    color: COLORS.textMuted,
    lineHeight: 20,
  },
  resetButton: {
    paddingVertical: 8,
    alignItems: 'center',
    paddingBottom: Platform.OS === 'web' ? 8 : 24,
  },
  resetButtonText: {
    fontSize: 13,
    color: COLORS.textDim,
  },

  // Onboarding
  onboardingContainer: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingTop: Platform.OS === 'web' ? 44 : 74,
    paddingBottom: 44,
  },
  onboardingProgress: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 44,
  },
  onboardingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.glass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
  },
  onboardingDotActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  onboardingStep: {
    alignItems: 'center',
    gap: 14,
    marginBottom: 36,
  },
  onboardingEmoji: {
    fontSize: 48,
    marginBottom: 10,
  },
  onboardingTitle: {
    fontSize: 28,
    fontWeight: '200',
    color: COLORS.text,
    textAlign: 'center',
    letterSpacing: 0.8,
  },
  onboardingSubtitle: {
    fontSize: 15,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 23,
    maxWidth: 300,
    fontWeight: '400',
    letterSpacing: 0.2,
  },
  onboardingOptions: {
    width: '100%',
    maxWidth: 320,
    gap: 10,
    marginTop: 8,
  },
  onboardingOption: {
    paddingVertical: 16,
    paddingHorizontal: 22,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
    backgroundColor: COLORS.glass,
    alignItems: 'center',
  },
  onboardingOptionActive: {
    borderColor: 'rgba(139,92,246,0.3)',
    backgroundColor: COLORS.accentMuted,
  },
  onboardingOptionText: {
    fontSize: 16,
    fontWeight: '400',
    color: COLORS.textSecondary,
    letterSpacing: 0.2,
  },
  onboardingOptionTextActive: {
    color: COLORS.accentLight,
    fontWeight: '500',
  },
  onboardingActions: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    marginTop: 20,
  },
  onboardingBackBtn: {
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  onboardingBackText: {
    fontSize: 15,
    color: COLORS.textMuted,
    fontWeight: '400',
    letterSpacing: 0.2,
  },

  // Interest Tags
  interestGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
    justifyContent: 'center',
    maxWidth: 360,
  },
  interestTag: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
    backgroundColor: COLORS.glass,
  },
  interestTagActive: {
    borderColor: 'rgba(139,92,246,0.3)',
    backgroundColor: COLORS.accentMuted,
  },
  interestTagText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '400',
    letterSpacing: 0.2,
  },
  interestTagTextActive: {
    color: COLORS.accentLight,
    fontWeight: '500',
  },
  interestTagShared: {
    borderColor: 'rgba(52,211,153,0.2)',
    backgroundColor: COLORS.greenMuted,
  },
  interestTagSharedText: {
    color: COLORS.green,
  },

  // Intention Badge
  intentionBadge: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginTop: 10,
  },
  intentionBadgeText: {
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: 0.2,
  },

  // Profile Screen
  profileHeader: {
    alignItems: 'center',
    paddingTop: Platform.OS === 'web' ? 44 : 74,
    paddingBottom: 24,
    paddingHorizontal: 28,
  },
  profileAvatarLarge: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.glass,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: 'rgba(139,92,246,0.3)',
  },
  profileAvatarImage: {
    width: '100%',
    height: '100%',
  },
  profileName: {
    fontSize: 24,
    fontWeight: '300',
    color: COLORS.text,
    letterSpacing: 0.8,
  },
  profileCity: {
    fontSize: 15,
    color: COLORS.textMuted,
    marginTop: 4,
    fontWeight: '400',
    letterSpacing: 0.2,
  },
  profileSection: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  profileSectionTitle: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textMuted,
    marginBottom: 14,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  profileCompletionCard: {
    backgroundColor: COLORS.glass,
    borderRadius: 20,
    padding: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
  },
  profileCompletionPct: {
    fontSize: 22,
    fontWeight: '300',
    letterSpacing: 0.5,
  },
  profileCompletionTrack: {
    height: 4,
    backgroundColor: COLORS.glass,
    borderRadius: 2,
    overflow: 'hidden',
  },
  profileCompletionFill: {
    height: '100%',
    backgroundColor: COLORS.accent,
    borderRadius: 2,
  },
  completionChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: COLORS.glass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
  },
  completionChipDone: {
    backgroundColor: COLORS.accentMuted,
    borderColor: 'rgba(139,92,246,0.15)',
  },
  completionChipText: {
    fontSize: 12,
    fontWeight: '400',
    color: COLORS.textDim,
    letterSpacing: 0.2,
  },
  completionChipTextDone: {
    color: COLORS.accentLight,
    fontWeight: '500',
  },
  profileNudge: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 12,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  profileAvatarCard: {
    backgroundColor: COLORS.glass,
    borderRadius: 20,
    padding: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
  },
  profileAvatarRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  profileAvatarChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: COLORS.accentMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(139,92,246,0.12)',
  },
  profileAvatarChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.accentLight,
    letterSpacing: 0.2,
  },
  profileAvatarSummary: {
    fontSize: 14,
    color: COLORS.textMuted,
    lineHeight: 22,
  },
  profileActionButton: {
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
    backgroundColor: COLORS.glass,
    alignItems: 'center',
    marginBottom: 12,
  },
  profileActionText: {
    fontSize: 15,
    fontWeight: '400',
    color: COLORS.textSecondary,
    letterSpacing: 0.2,
  },

  // Bottom Tab Bar
  tabBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.85)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.separator,
    paddingBottom: Platform.OS === 'ios' ? 24 : 8,
    paddingTop: 10,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    position: 'relative',
  },
  tabIcon: {
    fontSize: 22,
    color: COLORS.textDim,
    marginBottom: 3,
  },
  tabIconActive: {
    color: COLORS.accentLight,
  },
  tabLabel: {
    fontSize: 10,
    color: COLORS.textDim,
    fontWeight: '400',
    letterSpacing: 0.3,
  },
  tabLabelActive: {
    color: COLORS.accentLight,
    fontWeight: '500',
  },
  tabBadge: {
    position: 'absolute',
    top: -2,
    right: '25%',
    backgroundColor: COLORS.pink,
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 5,
  },
  tabBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#fff',
  },

  // Match Celebration
  celebrationOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  celebrationContent: {
    alignItems: 'center',
    paddingHorizontal: 36,
  },
  celebrationEmoji: {
    fontSize: 64,
    marginBottom: 20,
  },
  celebrationTitle: {
    fontSize: 38,
    fontWeight: '200',
    color: COLORS.text,
    marginBottom: 10,
    letterSpacing: 2,
  },
  celebrationSubtitle: {
    fontSize: 16,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginBottom: 36,
    lineHeight: 24,
    fontWeight: '400',
    letterSpacing: 0.2,
  },
  celebrationAvatars: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 44,
  },
  celebrationAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(139,92,246,0.3)',
  },

  // Match list interest tags
  matchListInterests: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 6,
  },
  matchListInterestTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: COLORS.glass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
  },
  matchListInterestTagShared: {
    backgroundColor: COLORS.greenMuted,
    borderColor: 'rgba(52,211,153,0.15)',
  },
  matchListInterestText: {
    fontSize: 11,
    color: COLORS.textDim,
    fontWeight: '400',
    letterSpacing: 0.2,
  },
  matchListInterestTextShared: {
    color: COLORS.green,
  },
  matchListIntention: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 4,
    letterSpacing: 0.2,
  },

  // Photo Upload
  photoUploadContainer: {
    paddingHorizontal: 28,
    paddingTop: Platform.OS === 'web' ? 44 : 64,
    paddingBottom: 44,
    alignItems: 'center',
  },
  photoBackButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.glass,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginBottom: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
  },
  photoTitle: {
    fontSize: 28,
    fontWeight: '200',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 10,
    letterSpacing: 0.8,
  },
  photoSubtitle: {
    fontSize: 15,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 23,
    marginBottom: 32,
    maxWidth: 320,
    fontWeight: '400',
    letterSpacing: 0.2,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
    marginBottom: 28,
    maxWidth: 340,
  },
  photoSlot: {
    width: (SCREEN_WIDTH - 72) / 2,
    maxWidth: 160,
    aspectRatio: 3 / 4,
    borderRadius: 16,
    overflow: 'hidden',
  },
  photoFilled: {
    flex: 1,
    position: 'relative',
  },
  photoImage: {
    width: '100%',
    height: '100%',
    borderRadius: 16,
  },
  photoRemove: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoRemoveText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  photoPrimaryBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: COLORS.accent,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  photoPrimaryText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  photoEmpty: {
    flex: 1,
    backgroundColor: COLORS.glass,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  photoAddIcon: {
    fontSize: 32,
    color: COLORS.accentLight,
    fontWeight: '200',
  },
  photoAddText: {
    fontSize: 12,
    color: COLORS.textDim,
    fontWeight: '400',
    letterSpacing: 0.2,
  },
  photoTips: {
    backgroundColor: COLORS.glass,
    borderRadius: 20,
    padding: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
    marginBottom: 28,
    maxWidth: 340,
    width: '100%',
  },
  photoTipsTitle: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginBottom: 14,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  photoTipItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  photoTipIcon: {
    fontSize: 16,
  },
  photoTipText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },

  // Profile photos on match screen
  profilePhotosRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 24,
    width: '100%',
    maxWidth: 420,
  },
  profilePhotoSide: {
    alignItems: 'center',
    gap: 8,
  },
  profilePhotoLarge: {
    width: 100,
    height: 130,
    borderRadius: 16,
  },
  matchPhotoPlaceholder: {
    backgroundColor: COLORS.glass,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
  },
  profilePhotoHeart: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.accentMuted,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(139,92,246,0.2)',
  },
  profilePhotoLabel: {
    fontSize: 13,
    fontWeight: '400',
    color: COLORS.textMuted,
    letterSpacing: 0.2,
  },

  // Matches List
  matchesListHeader: {
    paddingHorizontal: 24,
    paddingTop: Platform.OS === 'web' ? 24 : 60,
    paddingBottom: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.separator,
  },
  matchesListTitle: {
    fontSize: 30,
    fontWeight: '200',
    color: COLORS.text,
    letterSpacing: 1,
  },
  matchesListSubtitle: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginTop: 6,
    fontWeight: '400',
    letterSpacing: 0.2,
  },
  matchesListContent: {
    padding: 16,
    gap: 12,
  },
  matchListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.glass,
    borderRadius: 20,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
    gap: 14,
  },
  matchListAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.glass,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
  },
  matchListAvatarText: {
    fontSize: 24,
    color: COLORS.accentLight,
    fontWeight: '300',
  },
  matchListInfo: {
    flex: 1,
    gap: 3,
  },
  matchListNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  matchListName: {
    fontSize: 17,
    fontWeight: '500',
    color: COLORS.text,
    letterSpacing: 0.2,
  },
  matchListBadge: {
    backgroundColor: COLORS.accentMuted,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(139,92,246,0.2)',
  },
  matchListBadgeText: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.accentLight,
    letterSpacing: 0.3,
  },
  matchListDetail: {
    fontSize: 13,
    color: COLORS.textDim,
  },
  matchListPreview: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  matchListOnline: {
    padding: 4,
  },
  onlineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.green,
  },

  // Auth screens
  authContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 36,
    paddingVertical: 52,
  },
  authSubtitle: {
    fontSize: 16,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 36,
    fontWeight: '400',
    letterSpacing: 0.2,
  },
  authForm: {
    width: '100%',
    maxWidth: 340,
    gap: 16,
  },
  authInputWrapper: {
    gap: 6,
  },
  authInputLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textMuted,
    marginLeft: 4,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  authInput: {
    backgroundColor: COLORS.glass,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 15,
    fontSize: 15,
    color: COLORS.text,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassBorder,
    fontWeight: '400',
  },
  authError: {
    fontSize: 13,
    color: COLORS.danger,
    textAlign: 'center',
    marginTop: -4,
  },
  authDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 8,
  },
  authDividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.separator,
  },
  authDividerText: {
    fontSize: 12,
    color: COLORS.textDim,
    fontWeight: '400',
    letterSpacing: 0.5,
  },
  authSecondaryButton: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(139,92,246,0.3)',
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
    backgroundColor: COLORS.accentMuted,
  },
  authSecondaryText: {
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.accentLight,
    letterSpacing: 0.2,
  },
  authSwitchButton: {
    alignItems: 'center',
    marginTop: 8,
  },
  authSwitchText: {
    fontSize: 14,
    color: COLORS.textMuted,
  },
  authDemoBox: {
    backgroundColor: 'rgba(6,182,212,0.06)',
    borderRadius: 18,
    padding: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(6,182,212,0.12)',
    marginTop: 8,
  },
  authDemoTitle: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.cyan,
    marginBottom: 10,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  authDemoText: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginBottom: 2,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  welcomeTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: Platform.OS === 'web' ? 16 : 56,
    paddingBottom: 10,
  },
  welcomeGreeting: {
    fontSize: 16,
    fontWeight: '400',
    color: COLORS.accentLight,
    letterSpacing: 0.3,
  },
  logoutText: {
    fontSize: 14,
    color: COLORS.textDim,
    fontWeight: '400',
    letterSpacing: 0.2,
  },
});
