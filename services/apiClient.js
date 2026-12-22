import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_API_URL, DEFAULT_BASE_URL, STORAGE_KEYS } from '../utils/config';
import { safeJsonParse } from '../utils/apiUtils';

let currentApiUrl = DEFAULT_API_URL;
let currentBaseUrl = DEFAULT_BASE_URL;
let refreshPromise = null;
let onSessionExpiredCallback = null;

export function setOnSessionExpired(cb) {
  onSessionExpiredCallback = cb;
}

export async function loadApiUrlOverride() {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEYS.API_URL_OVERRIDE);
    if (saved && /localhost|127\.0\.0\.1|10\.0\.2\.2/i.test(saved)) {
      await AsyncStorage.removeItem(STORAGE_KEYS.API_URL_OVERRIDE);
      currentApiUrl = DEFAULT_API_URL;
      currentBaseUrl = DEFAULT_BASE_URL;
      return currentApiUrl;
    }
    if (saved && saved.trim()) {
      const clean = saved.trim().replace(/\/+$/, '');
      currentApiUrl = clean.endsWith('/api/v1') ? clean : `${clean}/api/v1`;
      currentBaseUrl = currentApiUrl.replace(/\/api\/v1$/, '');
    }
  } catch {
    // ignore storage error
  }
  return currentApiUrl;
}

export async function saveApiUrlOverride(url) {
  const trimmed = String(url || '').trim().replace(/\/+$/, '');
  if (!trimmed) {
    await AsyncStorage.removeItem(STORAGE_KEYS.API_URL_OVERRIDE);
    currentApiUrl = DEFAULT_API_URL;
    currentBaseUrl = DEFAULT_BASE_URL;
  } else {
    currentApiUrl = trimmed.endsWith('/api/v1') ? trimmed : `${trimmed}/api/v1`;
    currentBaseUrl = currentApiUrl.replace(/\/api\/v1$/, '');
    await AsyncStorage.setItem(STORAGE_KEYS.API_URL_OVERRIDE, currentApiUrl);
  }
  return currentApiUrl;
}

export function getApiUrl() {
  return currentApiUrl;
}

export function getBaseUrl() {
  return currentBaseUrl;
}

export function getMediaUrl(relativeOrFullUrl, accessToken) {
  if (!relativeOrFullUrl) return null;
  if (/^(https?:|file:|content:|data:)/i.test(relativeOrFullUrl)) return relativeOrFullUrl;
  const full = `${currentBaseUrl}${relativeOrFullUrl.startsWith('/') ? '' : '/'}${relativeOrFullUrl}`;
  if (!accessToken) return full;
  return `${full}${full.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(accessToken)}`;
}

export async function getStoredSession() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_SESSION);
    return safeJsonParse(raw, null);
  } catch {
    return null;
  }
}

export async function saveStoredSession(session) {
  if (!session) {
    await AsyncStorage.removeItem(STORAGE_KEYS.AUTH_SESSION);
    return;
  }
  await AsyncStorage.setItem(STORAGE_KEYS.AUTH_SESSION, JSON.stringify(session));
}

export const apiClient = axios.create({
  timeout: 20000,
  headers: { Accept: 'application/json' },
});

apiClient.interceptors.request.use(async (config) => {
  config.baseURL = currentApiUrl;
  const session = await getStoredSession();
  if (session?.accessToken && !config.headers?.Authorization) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${session.accessToken}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error?.config;
    const status = error?.response?.status;

    if (status === 401 && original && !original._retry && !String(original.url || '').includes('/auth/')) {
      original._retry = true;
      try {
        const session = await getStoredSession();
        if (!session?.refreshToken) throw new Error('No refresh token available');

        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${currentApiUrl}/auth/refresh`, { refreshToken: session.refreshToken })
            .then(async (r) => {
              const nextTokens = r.data?.data;
              if (!nextTokens?.accessToken) throw new Error('Invalid refresh response');
              const updated = {
                ...session,
                accessToken: nextTokens.accessToken,
                refreshToken: nextTokens.refreshToken || session.refreshToken,
              };
              await saveStoredSession(updated);
              return updated.accessToken;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }

        const newAccessToken = await refreshPromise;
        original.headers = original.headers || {};
        original.headers.Authorization = `Bearer ${newAccessToken}`;
        return apiClient(original);
      } catch (refreshErr) {
        await saveStoredSession(null);
        if (typeof onSessionExpiredCallback === 'function') {
          onSessionExpiredCallback();
        }
        return Promise.reject(refreshErr);
      }
    }

    return Promise.reject(error);
  }
);

export function extractApiError(error, fallback = 'Request failed. Check your connection to NaraCoo ERP.') {
  if (!error) return fallback;
  if (typeof error === 'string') return error;
  const resp = error?.response?.data;
  if (resp?.error?.message) return resp.error.message;
  if (resp?.message) return resp.message;
  if (error?.message === 'Network Error') {
    return `Cannot connect to NaraCoo ERP (${currentApiUrl}). Ensure backend is running and reachable.`;
  }
  return error?.message || fallback;
}
