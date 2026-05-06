import axios from "axios";
import * as SecureStore from "expo-secure-store";

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  "https://hanouty-api-docs-ahsv.onrender.com";

const TOKEN_KEY = "caddie_token";

console.debug("[API] Base URL:", API_URL);

/**
 * 🔥 In-memory token (IMPORTANT FIX)
 * Avoid async SecureStore inside interceptors
 */
let authToken: string | null = null;

/**
 * Call this after login/logout
 */
export const setAuthToken = (token: string | null) => {
  authToken = token;

  if (token) {
    SecureStore.setItemAsync(TOKEN_KEY, token);
  } else {
    SecureStore.deleteItemAsync(TOKEN_KEY);
  }
};

/**
 * Load token once on app start
 */
export const loadAuthToken = async () => {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  authToken = token;
  return token;
};

const api = axios.create({
  baseURL: API_URL,
  timeout: 60000,
  headers: {
    "Content-Type": "application/json",
  },
});

// ─────────────────────────────────────────────
// REQUEST INTERCEPTOR (SYNC - SAFE)
// ─────────────────────────────────────────────
api.interceptors.request.use((config) => {
  console.log("[AUTH DEBUG]", {
    hasToken: !!authToken,
    preview: authToken?.slice(0, 20),
  });

  if (authToken) {
    config.headers.Authorization = `Bearer ${authToken}`;
  }

  return config;
});

// ─────────────────────────────────────────────
// RESPONSE INTERCEPTOR (CONSISTENT UNWRAP)
// ─────────────────────────────────────────────
api.interceptors.response.use(
  (response) => {
    console.debug(`[API] ← ${response.status} ${response.config.url}`);

    // Always unwrap backend standard format:
    // { success, message, data }
    const data = response.data;

    if (data?.success === true) {
      return data.data;
    }

    return data;
  },
  (error) => {
    if (error.response) {
      console.error(
        `[API] ← ERROR ${error.response.status} ${error.config?.url}`,
        error.response.data,
      );
    } else {
      console.error(`[API] ← NETWORK ERROR`, error.message);
    }

    return Promise.reject(error);
  },
);

export default api;
