/**
 * Entangle API Client
 * Wraps all backend calls with JWT token management.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_BASE = __DEV__
  ? 'http://localhost:3000/api'
  : 'https://api.entangle.app/api'; // Update with your production URL

let accessToken = null;
let refreshToken = null;

// ── Token Management ──

async function loadTokens() {
  accessToken = await AsyncStorage.getItem('@entangle_access_token');
  refreshToken = await AsyncStorage.getItem('@entangle_refresh_token');
}

async function saveTokens(access, refresh) {
  accessToken = access;
  refreshToken = refresh;
  await AsyncStorage.setItem('@entangle_access_token', access);
  if (refresh) await AsyncStorage.setItem('@entangle_refresh_token', refresh);
}

async function clearTokens() {
  accessToken = null;
  refreshToken = null;
  await AsyncStorage.multiRemove(['@entangle_access_token', '@entangle_refresh_token']);
}

// ── Core Fetch Wrapper ──

async function apiFetch(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  let res = await fetch(url, { ...options, headers });

  // If 401 with TOKEN_EXPIRED, try refresh
  if (res.status === 401 && refreshToken) {
    const body = await res.json().catch(() => ({}));
    if (body.code === 'TOKEN_EXPIRED') {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        headers['Authorization'] = `Bearer ${accessToken}`;
        res = await fetch(url, { ...options, headers });
      }
    }
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error(err.error || `API error: ${res.status}`);
  }

  return res.json();
}

async function refreshAccessToken() {
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    await saveTokens(data.accessToken, data.refreshToken);
    return true;
  } catch {
    return false;
  }
}

// ── Auth ──

const API = {
  async init() {
    await loadTokens();
  },

  async login(email, password) {
    const data = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    await saveTokens(data.accessToken, data.refreshToken);
    return data.user;
  },

  async signup(name, email, password) {
    const data = await apiFetch('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    await saveTokens(data.accessToken, data.refreshToken);
    return data.user;
  },

  async logout() {
    try {
      await apiFetch('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) });
    } catch {
      // Silent fail — clear tokens regardless
    }
    await clearTokens();
  },

  async getCurrentUser() {
    if (!accessToken) return null;
    try {
      const data = await apiFetch('/auth/me');
      return data.user;
    } catch {
      return null;
    }
  },

  // ── Profile ──

  async getProfile() {
    return apiFetch('/users/profile');
  },

  async updateProfile(updates) {
    return apiFetch('/users/profile', {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },

  async saveAvatar(avatarAnalysis, conversationHistory) {
    return apiFetch('/users/avatar', {
      method: 'POST',
      body: JSON.stringify({ avatarAnalysis, conversationHistory }),
    });
  },

  // ── Matches ──

  async getMatches(status = 'active') {
    const data = await apiFetch(`/matches?status=${status}`);
    return data.matches;
  },

  async getMatch(matchId) {
    const data = await apiFetch(`/matches/${matchId}`);
    return data.match;
  },

  async simulateMatch() {
    const data = await apiFetch('/matches/simulate', { method: 'POST' });
    return data.matches;
  },

  async archiveMatch(matchId) {
    return apiFetch(`/matches/${matchId}/archive`, { method: 'PUT' });
  },

  async getMatchInsights(matchId) {
    const data = await apiFetch(`/matches/${matchId}/insights`);
    return data.insights;
  },

  // ── Spins ──

  async getSpinBalance() {
    const data = await apiFetch('/spins/balance');
    return data;
  },

  async useSpin() {
    const data = await apiFetch('/spins/use', { method: 'POST' });
    return data;
  },

  async getSpinHistory() {
    const data = await apiFetch('/spins/history');
    return data.transactions;
  },

  // ── Chat (Wingman) ──

  async getChatHistory(matchId, options = {}) {
    let url = `/chat/${matchId}`;
    const params = [];
    if (options.limit) params.push(`limit=${options.limit}`);
    if (options.before) params.push(`before=${options.before}`);
    if (params.length) url += '?' + params.join('&');
    const data = await apiFetch(url);
    return data.messages;
  },

  async sendChatMessage(matchId, content) {
    return apiFetch(`/chat/${matchId}`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
  },

  async getUnreadCount() {
    const data = await apiFetch('/chat/unread/count');
    return data; // returns { unreadCount, unreadMatches }
  },

  // ── Payments & Subscriptions ──

  async getPlans() {
    const data = await apiFetch('/payments/plans');
    return data.plans;
  },

  async getSubscription() {
    return apiFetch('/payments/subscription');
  },

  async createPaymentOrder(planId) {
    return apiFetch('/payments/create-order', {
      method: 'POST',
      body: JSON.stringify({ planId }),
    });
  },

  async verifyPayment(paymentData) {
    return apiFetch('/payments/verify', {
      method: 'POST',
      body: JSON.stringify(paymentData),
    });
  },

  async cancelSubscription() {
    return apiFetch('/payments/cancel', { method: 'POST' });
  },

  async getPaymentHistory() {
    const data = await apiFetch('/payments/history');
    return data.payments;
  },

  // ── Vibe Checks ──

  async startVibeCheck(matchId) {
    return apiFetch(`/vibe-checks/${matchId}/start`, { method: 'POST' });
  },

  async answerVibeCheck(vibeCheckId, questionIndex, answerIndex) {
    return apiFetch(`/vibe-checks/${vibeCheckId}/answer`, {
      method: 'POST',
      body: JSON.stringify({ questionIndex, answerIndex }),
    });
  },

  async completeVibeCheck(vibeCheckId) {
    return apiFetch(`/vibe-checks/${vibeCheckId}/complete`, { method: 'POST' });
  },

  async getVibeCheck(matchId) {
    const data = await apiFetch(`/vibe-checks/${matchId}`);
    return data.vibeCheck;
  },

  // ── Likes (Who Liked You) ──

  async getLikes() {
    return apiFetch('/likes');
  },

  async getLikesCount() {
    return apiFetch('/likes/count');
  },

  async markLikesSeen() {
    return apiFetch('/likes/mark-seen', { method: 'PUT' });
  },

  // ── Deep Dive (AI Conversation for Avatar) ──

  async sendDeepDiveMessage(content) {
    return apiFetch('/users/deep-dive', {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
  },

  async buildAvatar(conversationHistory) {
    return apiFetch('/users/build-avatar', {
      method: 'POST',
      body: JSON.stringify({ conversationHistory }),
    });
  },

  async getWingmanTip(lastMessage, matchData, avatarSummary) {
    return apiFetch('/users/wingman-tip', {
      method: 'POST',
      body: JSON.stringify({ lastMessage, matchData, avatarSummary }),
    });
  },
};

export default API;
