const API_BASE_KEY = 'silent_sos_api_base';

export const isNativePlatform = () =>
  typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());

export const getDefaultApiBase = () => {
  if (import.meta.env.VITE_API_BASE) return import.meta.env.VITE_API_BASE;
  if (isNativePlatform()) return 'http://10.0.2.2:8000/api';
  return '/api';
};

export const getApiBase = () => {
  const custom = localStorage.getItem(API_BASE_KEY);
  return (custom && custom.trim()) || getDefaultApiBase();
};

export const setApiBase = (url) => {
  const cleaned = (url || '').trim().replace(/\/+$/, '');
  if (!cleaned) {
    localStorage.removeItem(API_BASE_KEY);
  } else {
    localStorage.setItem(API_BASE_KEY, cleaned);
  }
};

const USER_TOKEN_KEY = 'silent_sos_user_token';
const GUARDIAN_TOKEN_KEY = 'silent_sos_guardian_token';
const LEGACY_TOKEN_KEY = 'silent_sos_token';

export const getUserToken = () =>
  localStorage.getItem(USER_TOKEN_KEY) || localStorage.getItem(LEGACY_TOKEN_KEY);

export const setUserToken = (token) => {
  localStorage.setItem(USER_TOKEN_KEY, token);
};

export const clearUserToken = () => {
  localStorage.removeItem(USER_TOKEN_KEY);
  localStorage.removeItem(LEGACY_TOKEN_KEY);
};

export const getGuardianToken = () => localStorage.getItem(GUARDIAN_TOKEN_KEY);

export const setGuardianToken = (token) => {
  localStorage.setItem(GUARDIAN_TOKEN_KEY, token);
};

export const clearGuardianToken = () => {
  localStorage.removeItem(GUARDIAN_TOKEN_KEY);
};

// Backwards-compatible aliases
export const getAuthToken = () => getGuardianToken() || getUserToken();
export const setAuthToken = (token) => setGuardianToken(token);
export const clearAuthToken = () => {
  clearGuardianToken();
};

async function request(path, { tokenRole = null, ...options } = {}) {
  let token = null;
  if (tokenRole === 'user') {
    token = getUserToken();
  } else if (tokenRole === 'guardian') {
    token = getGuardianToken();
  }

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Token ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${getApiBase()}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `HTTP ${res.status}`);
  }

  if (res.status === 204) return null;

  return res.json();
}

export const api = {
  // Authentication
  register: async (payload) => {
    const data = await request('/auth/register/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data.token) setGuardianToken(data.token);
    return data;
  },

  createDeviceAccount: async () => {
    const data = await request('/auth/device/', { method: 'POST' });
    if (data.token) setUserToken(data.token);
    return data;
  },

  login: async (payload) => {
    const data = await request('/auth/login/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data.token) setGuardianToken(data.token);
    return data;
  },

  logout: () => {
    clearGuardianToken();
  },

  // Guardian connection
  createGuardianInvitation: () =>
    request('/guardian/invite/', {
      method: 'POST',
      tokenRole: 'user',
    }),

  joinAsGuardian: (invitationCode) =>
    request('/guardian/join/', {
      method: 'POST',
      tokenRole: 'guardian',
      body: JSON.stringify({
        invitation_code: invitationCode,
      }),
    }),

  getGuardianDashboard: () =>
    request('/guardian/dashboard/', {
      tokenRole: 'guardian',
    }),

  resolveGuardianAlert: (id) =>
    request(`/guardian/alerts/${id}/resolve/`, {
      method: 'POST',
      tokenRole: 'guardian',
    }),

  resolveGuardianJourney: (id) =>
    request(`/guardian/journeys/${id}/resolve/`, {
      method: 'POST',
      tokenRole: 'guardian',
    }),

  fetchSOSAudioBlobUrl: async (alertId) => {
    const token = getGuardianToken() || getUserToken();
    const res = await fetch(`${getApiBase()}/sos/${alertId}/audio/`, {
      headers: token ? { Authorization: `Token ${token}` } : {},
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  // Health
  health: () => request('/health/'),

  // SOS alerts (User device token)
  getSOSAlerts: () => request('/sos/', { tokenRole: 'user' }),

  createSOSAlert: (payload) =>
    request('/sos/', {
      method: 'POST',
      tokenRole: 'user',
      body: JSON.stringify(payload),
    }),

  updateSOSAlert: (id, payload) =>
    request(`/sos/${id}/`, {
      method: 'PATCH',
      tokenRole: 'user',
      body: JSON.stringify(payload),
    }),

  uploadSOSAudio: async (id, audioBlob, audioStatus = 'Silent Mic Evidence Uploaded') => {
    const token = getUserToken();
    const formData = new FormData();
    formData.append('audio', audioBlob, `sos_${id}.webm`);
    formData.append('audio_status', audioStatus);

    const res = await fetch(`${getApiBase()}/sos/${id}/audio/`, {
      method: 'POST',
      headers: token ? { Authorization: `Token ${token}` } : {},
      body: formData,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return res.json();
  },

  resolveAllSOS: () =>
    request('/sos/resolve-all/', {
      method: 'POST',
      tokenRole: 'user',
    }),

  // Incident reports (Public / anonymous)
  getReports: () => request('/reports/'),

  createReport: (payload) =>
    request('/reports/', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // AI insights (Public)
  getAIInsights: ({ start, destination, time } = {}) => {
    const params = new URLSearchParams();
    if (start) params.set('start', start);
    if (destination) params.set('destination', destination);
    if (time) params.set('time', time);
    const qs = params.toString();
    return request(`/ai-insights/${qs ? `?${qs}` : ''}`);
  },

  // Smart Journey Check-in (User device token)
  getJourneys: () => request('/journeys/', { tokenRole: 'user' }),

  createJourney: (payload) =>
    request('/journeys/', {
      method: 'POST',
      tokenRole: 'user',
      body: JSON.stringify(payload),
    }),

  updateJourneyAction: (id, action) =>
    request(`/journeys/${id}/action/`, {
      method: 'PATCH',
      tokenRole: 'user',
      body: JSON.stringify({ action }),
    }),
};
