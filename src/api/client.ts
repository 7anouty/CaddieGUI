import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://hanouty-api-docs-ahsv.onrender.com';
const TOKEN_KEY = 'caddie_token';

console.debug('[API] Base URL:', API_URL);

const api = axios.create({
  baseURL: API_URL,
  timeout: 60_000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Request interceptor ───────────────────────────────────────────────────────

api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
    console.debug(`[API] → ${config.method?.toUpperCase()} ${config.baseURL}${config.url} | auth: token attached (${token.slice(0, 20)}...)`);
  } else {
    console.debug(`[API] → ${config.method?.toUpperCase()} ${config.baseURL}${config.url} | auth: none`);
  }
  if (config.data) {
    console.debug('[API] → body:', JSON.stringify(config.data));
  }
  return config;
});

// ── Response interceptor ──────────────────────────────────────────────────────

api.interceptors.response.use(
  (response) => {
    console.debug(`[API] ← ${response.status} ${response.config.url} | raw:`, JSON.stringify(response.data).slice(0, 200));
    // Backend wraps all responses in { success, message, data }
    if (response.data?.success === true) {
      console.debug('[API] ← envelope unwrapped — data:', JSON.stringify(response.data.data).slice(0, 200));
      return response.data.data;
    }
    return response.data;
  },
  (error) => {
    if (error.response) {
      // Server replied with a non-2xx status
      console.error(`[API] ← ERROR ${error.response.status} ${error.config?.url} | body:`, JSON.stringify(error.response.data));
    } else {
      // No response — network error, timeout, DNS failure, etc.
      console.error(`[API] ← NETWORK ERROR | code: ${error.code} | message: ${error.message} | url: ${error.config?.url}`);
    }
    return Promise.reject(error);
  },
);

export default api;