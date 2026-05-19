import axios from "axios";
import * as SecureStore from "expo-secure-store";

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  "https://hanouty-api-docs-ahsv.onrender.com";

const TOKEN_KEY = "caddie_token";
const REFRESH_TOKEN_KEY = "caddie_refresh_token";
const CADDIE_SESSION_KEY = "caddie_session";
const PANIER_ID_KEY = "panier_id";

console.debug("[API] Base URL:", API_URL);

// ─────────────────────────────────────────────
// IN-MEMORY TOKENS (sync-safe for interceptors)
// ─────────────────────────────────────────────

let authToken: string | null = null;
let refreshToken: string | null = null;
let isRefreshing = false;
let refreshQueue: { resolve: (t: string) => void; reject: (e: any) => void }[] = [];

// ─────────────────────────────────────────────
// SESSION DATA (caddie & panier)
// ─────────────────────────────────────────────

export interface CaddieSession {
  idCaddie: string;
  idPanier: string;
  userId: string;
  clientId: string;
  customerName: string;
  allergies: string[];
  token: string;
  createdAt: number; // timestamp
  isMemoryOnly: boolean; // if true, don't persist to SecureStore
}

let currentSession: CaddieSession | null = null;

/**
 * Set caddie session after successful QR authentication.
 * Persists to SecureStore unless isMemoryOnly=true (for kiosk/tablet modes).
 */
export const setCaddieSession = async (
  session: CaddieSession,
  isMemoryOnly?: boolean
) => {
  const sessionData = { ...session, isMemoryOnly: isMemoryOnly ?? false };
  currentSession = sessionData;

  if (!isMemoryOnly) {
    await SecureStore.setItemAsync(CADDIE_SESSION_KEY, JSON.stringify(sessionData));
  }
  setAuthToken(session.token); // Use JWT from QR auth
};

/**
 * Load caddie session from SecureStore on app start.
 * Returns null if no session exists or session is too old.
 */
export const loadCaddieSession = async (): Promise<CaddieSession | null> => {
  try {
    const stored = await SecureStore.getItemAsync(CADDIE_SESSION_KEY);
    if (!stored) return null;

    const session: CaddieSession = JSON.parse(stored);
    const ageMinutes = (Date.now() - session.createdAt) / 1000 / 60;

    // Auto-expire sessions older than 24 hours
    if (ageMinutes > 1440) {
      await clearCaddieSession();
      return null;
    }

    currentSession = session;
    setAuthToken(session.token);
    return session;
  } catch (err) {
    console.error("[API] Failed to load caddie session:", err);
    return null;
  }
};

/**
 * Clear caddie session and related tokens.
 */
export const clearCaddieSession = async () => {
  currentSession = null;
  setAuthToken(null);
  setRefreshToken(null);
  await Promise.all([
    SecureStore.deleteItemAsync(CADDIE_SESSION_KEY),
    SecureStore.deleteItemAsync(TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
    SecureStore.deleteItemAsync(PANIER_ID_KEY),
  ]);
};

export const getCaddieSession = (): CaddieSession | null => currentSession;

// ─────────────────────────────────────────────
// PANIER ID PERSISTENCE
// ─────────────────────────────────────────────
// Persists the active panier ID across restarts so CartContext can resume
// the existing ACTIVE panier without re-fetching or re-creating one.

export const savePanierId = (id: string) =>
  SecureStore.setItemAsync(PANIER_ID_KEY, id);

export const loadPanierId = () =>
  SecureStore.getItemAsync(PANIER_ID_KEY);

export const clearPanierId = () =>
  SecureStore.deleteItemAsync(PANIER_ID_KEY);

// ─────────────────────────────────────────────
// TOKEN MANAGEMENT
// ─────────────────────────────────────────────

const drainQueue = (newToken: string) => {
  refreshQueue.forEach(({ resolve }) => resolve(newToken));
  refreshQueue = [];
};

const rejectQueue = (err: any) => {
  refreshQueue.forEach(({ reject }) => reject(err));
  refreshQueue = [];
};

export const setAuthToken = (token: string | null) => {
  authToken = token;
  if (token) {
    SecureStore.setItemAsync(TOKEN_KEY, token);
  } else {
    SecureStore.deleteItemAsync(TOKEN_KEY);
  }
};

export const setRefreshToken = (token: string | null) => {
  refreshToken = token;
  if (token) {
    SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
  } else {
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
  }
};

export const setTokensMemoryOnly = (access: string | null, refresh: string | null) => {
  authToken = access;
  refreshToken = refresh;
};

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
    const url = response.config.url || '';
    // Suppress logs for noisy polling endpoints
    const isPolling = url.includes('/fidelite/me') || url.includes('/users/me');
    if (!isPolling) {
      console.debug(`[API] ← ${response.status} ${url}`);
    }
    const data = response.data;
    if (data?.success === true) return data.data;
    return data;
  },
  async (error) => {
    const originalRequest = error.config;

    if (error.response) {
      console.error(
        `[API] ← ERROR ${error.response.status} ${error.config?.url}`,
        error.response.data
      );
    } else {
      console.error(`[API] ← NETWORK ERROR`, error.message);
      return Promise.reject(error);
    }

    const status = error.response?.status;

    if (
      status === 401 &&
      refreshToken &&
      !originalRequest._retry &&
      !originalRequest.url?.includes("/auth/refresh")
    ) {
      originalRequest._retry = true;

      if (isRefreshing) {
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
        await clearCaddieSession();
        rejectQueue(refreshError);
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;