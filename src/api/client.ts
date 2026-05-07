import axios from "axios";
import * as SecureStore from "expo-secure-store";

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  "https://hanouty-api-docs-ahsv.onrender.com";

const TOKEN_KEY = "caddie_token";
const REFRESH_TOKEN_KEY = "caddie_refresh_token";

console.debug("[API] Base URL:", API_URL);

// ─────────────────────────────────────────────
// IN-MEMORY TOKENS (sync-safe for interceptors)
// ─────────────────────────────────────────────

let authToken: string | null = null;
let refreshToken: string | null = null;
let isRefreshing = false;
// Queue of { resolve, reject } for requests that arrived during a refresh
let refreshQueue: { resolve: (t: string) => void; reject: (e: any) => void }[] = [];

const drainQueue = (newToken: string) => {
  refreshQueue.forEach(({ resolve }) => resolve(newToken));
  refreshQueue = [];
};

const rejectQueue = (err: any) => {
  refreshQueue.forEach(({ reject }) => reject(err));
  refreshQueue = [];
};

/** Call after login / on restore — persists to SecureStore */
export const setAuthToken = (token: string | null) => {
  authToken = token;
  if (token) {
    SecureStore.setItemAsync(TOKEN_KEY, token);
  } else {
    SecureStore.deleteItemAsync(TOKEN_KEY);
  }
};

/** Call after login / on restore — persists to SecureStore */
export const setRefreshToken = (token: string | null) => {
  refreshToken = token;
  if (token) {
    SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
  } else {
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
  }
};

/**
 * Set tokens in memory ONLY — does not touch SecureStore.
 * Use for tablet/kiosk sessions that must not persist across restarts.
 */
export const setTokensMemoryOnly = (access: string | null, refresh: string | null) => {
  authToken = access;
  refreshToken = refresh;
};

/** Load both tokens on app start */
export const loadAuthToken = async () => {
  const [access, refresh] = await Promise.all([
    SecureStore.getItemAsync(TOKEN_KEY),
    SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
  ]);
  authToken = access;
  refreshToken = refresh;
  return access;
};

const api = axios.create({
  baseURL: API_URL,
  timeout: 60000,
  headers: { "Content-Type": "application/json" },
});

// ─────────────────────────────────────────────
// REQUEST INTERCEPTOR
// ─────────────────────────────────────────────
api.interceptors.request.use((config) => {
  if (authToken) {
    config.headers.Authorization = `Bearer ${authToken}`;
  }
  return config;
});

// ─────────────────────────────────────────────
// RESPONSE INTERCEPTOR — unwrap + auto-refresh
// ─────────────────────────────────────────────
api.interceptors.response.use(
  (response) => {
    console.debug(`[API] ← ${response.status} ${response.config.url}`);
    const data = response.data;
    if (data?.success === true) return data.data;
    return data;
  },
  async (error) => {
    const originalRequest = error.config;

    if (error.response) {
      console.error(
        `[API] ← ERROR ${error.response.status} ${error.config?.url}`,
        error.response.data,
      );
    } else {
      console.error(`[API] ← NETWORK ERROR`, error.message);
      return Promise.reject(error);
    }

    const status = error.response?.status;

    // ── Auto-refresh on 401 ──────────────────────────────────────────────────
    // Only attempt if: it's a 401, we have a refresh token, and this isn't
    // already a retry or the refresh call itself.
    if (
      status === 401 &&
      refreshToken &&
      !originalRequest._retry &&
      !originalRequest.url?.includes("/auth/refresh")
    ) {
      originalRequest._retry = true;

      if (isRefreshing) {
        // Another request is already refreshing — queue this one
        return new Promise((resolve, reject) => {
          refreshQueue.push({ resolve, reject });
        }).then((newToken) => {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return api(originalRequest);
        });
      }

      isRefreshing = true;

      try {
        console.debug("[API] Access token expired — attempting refresh");
        // Use axios directly to avoid the interceptor loop on this call
        const res = await axios.post(`${API_URL}/auth/refresh`, {
          refreshToken,
        });

        const payload = res.data?.data ?? res.data;
        const newAccess: string = payload.accessToken;
        const newRefresh: string = payload.refreshToken ?? refreshToken;

        setAuthToken(newAccess);
        setRefreshToken(newRefresh);

        console.debug("[API] Token refreshed successfully");
        drainQueue(newAccess);

        originalRequest.headers.Authorization = `Bearer ${newAccess}`;
        return api(originalRequest);
      } catch (refreshError) {
        console.error("[API] Refresh failed — clearing session", refreshError);
        // Wipe tokens so the user is redirected to login
        setAuthToken(null);
        setRefreshToken(null);
        rejectQueue(refreshError);
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export default api;