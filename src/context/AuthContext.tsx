import { authApi } from "@/src/api/auth";
import { iotApi } from "@/src/api/iot";
import * as SecureStore from "expo-secure-store";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  loadAuthToken,
  setAuthToken,
  setRefreshToken,
  setTokensMemoryOnly,
  setCaddieSession,
} from "../api/client";
import { productsApi } from "../api/products";
import { usersApi } from "../api/users";
import { walkoutSocket } from "../services/socket/walkoutSocket";

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────

type Role = "client" | "employe";

type UserDTO = {
  idUtilisateur: string;
  role: string;
  prenom?: string;
  nom?: string;
  email?: string;
  numTelephone?: string;
};

type AuthContextType = {
  isLoading: boolean;
  isAuthenticated: boolean;
  role: Role | null;
  userId: string | null;

  signIn: (
    username: string,
    password: string,
  ) => Promise<{ error?: string; role?: Role }>;

  signUp: (data: {
    username: string;
    password: string;
    prenom: string;
    nom: string;
    numTelephone: string;
    email: string;
  }) => Promise<{ error?: string }>;

  qrLogin: (
    qrCode: string,
    cartDeviceId: string,
  ) => Promise<{ error?: string; role?: Role }>;

  signOut: () => Promise<void>;
  client: any | null;
  employe: any | null;
  utilisateur: any | null;

  updateUser: (data: any) => Promise<any>;
  updatePreferences: (a: any, b: any, c: any) => Promise<any>;
  toggleFavorite: (product: { id: any }) => Promise<void>;
  rateProduct: (productId: any, note: number) => Promise<void>;
  /** Map of productId → user's personal rating (1–5). Populated optimistically on rateProduct. */
  userRatings: Record<string, number>;

  walletBalance: number;
  walletPoints: number;
  points: number;
  /** Re-fetches GET /users/me and refreshes client (solde, points, favoris…) in context. */
  refreshClient: () => Promise<void>;
};

// ─────────────────────────────────────────────────────────────
// CONTEXT
// ─────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextType | null>(null);

const TOKEN_KEY = "caddie_token";
const REFRESH_TOKEN_KEY = "caddie_refresh_token";
const SESSION_KEY = "caddie_session";

// ─────────────────────────────────────────────────────────────
// PROVIDER
// ─────────────────────────────────────────────────────────────

export function AuthProvider({
  children,
  isTablet = false,
}: {
  children: ReactNode;
  isTablet?: boolean;
}) {
  const initRef = useRef(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [role, setRole] = useState<Role | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  // cached user (VERY IMPORTANT for your UI refresh issue)
  const [client, setClient] = useState<any>(null);
  const [employe, setEmploye] = useState<any>(null);
  const [utilisateur, setUtilisateur] = useState<any>(null);

  // Local map of productId → user's own rating (optimistic, persists per session)
  const [userRatings, setUserRatings] = useState<Record<string, number>>({});

  // ─────────────────────────────────────────────
  // LOAD SESSION
  // ─────────────────────────────────────────────

  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    (async () => {
      try {
        if (isTablet) {
          setIsLoading(false);
          return;
        }
        // Load both tokens into memory before any API call.
        // loadAuthToken reads TOKEN_KEY + REFRESH_TOKEN_KEY from SecureStore
        // and sets the in-memory variables used by the axios interceptor.
        const token = await loadAuthToken();

        if (token) {
          const me = await authApi.getMe();

          const response = me.data ?? me;
          const user = response.utilisateur;

          const reverseMapping: Record<string, string> = {
            GLUTEN: "Gluten",
            LAIT: "Lactose",
            SUCRE: "Sucre",
            NOIX: "Noix",
            SOJA: "Soja",
            POISSON: "Poisson",
            BIO: "Bio",
            VEGETARIEN: "Végétarien",
            VEGAN: "Vegan",
            SANS_COLORANT: "Sans colorant",
            SANS_AROME: "Sans arôme",
          };

          const mapBack = (arr: string[]) =>
            (arr || []).map((val) => reverseMapping[val] || val);

          const mergedClient = {
            ...user,
            ...(user.client ?? {}),
            preferences: mapBack(
              user.client?.preferencesAlimentaires ??
              user.preferencesAlimentaires ??
              [],
            ),
            allergies: mapBack(user.client?.allergies ?? user.allergies ?? []),
          };

          setUtilisateur(user);
          setClient(mergedClient);
          setEmploye(user.employe ?? null);
          setUserId(user.idUtilisateur);
          setRole(
            user.role === "EMPLOYE" || user.role === "GERANT"
              ? "employe"
              : "client",
          );

          setIsAuthenticated(true);
          walkoutSocket.connect(token);
        }
      } catch (err: any) {
        console.log("[Auth] restore failed", err);
        // If the token is expired/invalid (401), clear it so the user
        // gets redirected to login instead of being stuck in a broken
        // authenticated state with no working API calls.
        const status = err?.response?.status;
        if (status === 401 || status === 403) {
          setAuthToken(null);
          await SecureStore.deleteItemAsync(TOKEN_KEY);
          await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
          // Fall through — isAuthenticated stays false, user goes to login
        } else {
          // Network error or other — try falling back to cached session
          const raw = await SecureStore.getItemAsync(SESSION_KEY);
          if (raw) {
            try {
              const session = JSON.parse(raw);
              setRole(session.type);
              setIsAuthenticated(true);
            } catch {
              // Corrupt session — ignore
            }
          }
        }
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  // ─────────────────────────────────────────────
  // SIGN IN
  // ─────────────────────────────────────────────

  const qrLogin = async (qrCode: string, cartDeviceId: string) => {
    try {
      // 1. Call IoT endpoint to validate QR and get the token
      const data = await iotApi.scanQrLogin(qrCode, cartDeviceId);
      const token = data.token;

      if (!token) throw new Error("No token returned from QR login");

      // 2. Initialize caddie session (critical for CartContext to know our panierId & allergies)
      await setCaddieSession({
        idCaddie: cartDeviceId,
        idPanier: data.panierId,
        userId: data.userId,
        clientId: data.clientId,
        customerName: data.customerName,
        allergies: data.allergies,
        token: data.token,
        createdAt: Date.now(),
        isMemoryOnly: true,
      }, true);

      // Set token in memory only — overrides any persistence from setCaddieSession
      setTokensMemoryOnly(token, null);

      // 3. Fetch full user profile
      const me = await authApi.getMe();
      const meResponse = me.data ?? me;
      const user = meResponse.utilisateur;

      const resolvedRole: Role =
        user.role === "EMPLOYE" || user.role === "GERANT"
          ? "employe"
          : "client";

      const reverseMapping: Record<string, string> = {
        GLUTEN: "Gluten",
        LAIT: "Lactose",
        SUCRE: "Sucre",
        NOIX: "Noix",
        SOJA: "Soja",
        POISSON: "Poisson",
        BIO: "Bio",
        VEGETARIEN: "Végétarien",
        VEGAN: "Vegan",
        SANS_COLORANT: "Sans colorant",
        SANS_AROME: "Sans arôme",
      };
      const mapBack = (arr: string[]) =>
        (arr || []).map((val) => reverseMapping[val] || val);

      const mergedClient = {
        ...user,
        ...(user.client ?? {}),
        preferences: mapBack(
          user.client?.preferencesAlimentaires ??
          user.preferencesAlimentaires ??
          [],
        ),
        allergies: mapBack(user.client?.allergies ?? user.allergies ?? []),
      };

      setUtilisateur(user);
      setClient(mergedClient);
      setEmploye(user.employe ?? null);
      setUserId(user.idUtilisateur);
      setRole(resolvedRole);
      setIsAuthenticated(true);
      walkoutSocket.connect(token);

      return { role: resolvedRole };
    } catch (err: any) {
      console.error("[Auth] QR login error:", err);
      // Clear in-memory token so a failed scan doesn't leave stale state
      setTokensMemoryOnly(null, null);
      return {
        error: err?.response?.data?.message ?? "QR Login failed",
      };
    }
  };

  const signIn = async (username: string, password: string) => {
    try {
      const res = await authApi.login(username, password);

      const data = res.data ?? res;

      const user = data.user;
      const token = data.accessToken;
      const refresh = data.refreshToken ?? null;

      if (isTablet) {
        // Tablet/kiosk: keep tokens in memory only so the session
        // resets on next app launch without persisting to SecureStore.
        setTokensMemoryOnly(token, refresh);
      } else {
        // Normal device: persist both tokens so auto-refresh works
        // across restarts and the user stays logged in.
        setAuthToken(token);
        setRefreshToken(refresh);
      }

      const resolvedRole: Role =
        user.role === "EMPLOYE" || user.role === "GERANT"
          ? "employe"
          : "client";

      setUserId(user.idUtilisateur);
      setRole(resolvedRole);
      setIsAuthenticated(true);

      setUtilisateur(user);

      const reverseMapping: Record<string, string> = {
        GLUTEN: "Gluten",
        LAIT: "Lactose",
        SUCRE: "Sucre",
        NOIX: "Noix",
        SOJA: "Soja",
        POISSON: "Poisson",
        BIO: "Bio",
        VEGETARIEN: "Végétarien",
        VEGAN: "Vegan",
        SANS_COLORANT: "Sans colorant",
        SANS_AROME: "Sans arôme",
      };
      const mapBack = (arr: string[]) =>
        (arr || []).map((val) => reverseMapping[val] || val);

      const mergedClient = {
        ...user,
        ...(user.client ?? {}),
        preferences: mapBack(
          user.client?.preferencesAlimentaires ??
          user.preferencesAlimentaires ??
          [],
        ),
        allergies: mapBack(user.client?.allergies ?? user.allergies ?? []),
      };
      setClient(mergedClient);
      setEmploye(user.employe ?? null);
      walkoutSocket.connect(token);
      return { role: resolvedRole };
    } catch (err: any) {
      return {
        error: err?.response?.data?.message ?? "Login failed",
      };
    }
  };

  // ─────────────────────────────────────────────
  // SIGN UP
  // ─────────────────────────────────────────────

  const signUp = async (data: any) => {
    try {
      await authApi.register(data);
      return {};
    } catch (err: any) {
      const errorData = err?.response?.data;
      if (err?.response?.status === 400 || Array.isArray(errorData?.message)) {
        return {
          error:
            "Données d'inscription invalides. Veuillez vérifier vos informations.",
        };
      }
      return {
        error: errorData?.message ?? "Signup failed",
      };
    }
  };

  // ─────────────────────────────────────────────
  // SIGN OUT
  // ─────────────────────────────────────────────

  const signOut = async () => {
    if (isTablet) {
      // Tablet: only clear in-memory state, nothing was ever persisted
      setTokensMemoryOnly(null, null);
    } else {
      setAuthToken(null);
      setRefreshToken(null);
      await SecureStore.deleteItemAsync(SESSION_KEY);
    }

    setIsAuthenticated(false);
    setRole(null);
    setUserId(null);

    setClient(null);
    setEmploye(null);
    setUtilisateur(null);
  };

  // ─────────────────────────────────────────────
  // REFRESH CLIENT (wallet balance, points, favourites)
  // ─────────────────────────────────────────────
  // Calls GET /users/me and re-hydrates the client slice so that fields like
  // solde (wallet balance) and points are always fresh after navigating to
  // the profil screen or returning from a Chargily top-up redirect.

  const refreshClient = useCallback(async () => {
    try {
      const refreshed = await usersApi.getMe();
      const user = (refreshed as any)?.data ?? refreshed;
      if (!user) return;

      const reverseMapping: Record<string, string> = {
        GLUTEN: "Gluten", LAIT: "Lactose", SUCRE: "Sucre", NOIX: "Noix",
        SOJA: "Soja", POISSON: "Poisson", BIO: "Bio",
        VEGETARIEN: "Végétarien", VEGAN: "Vegan",
        SANS_COLORANT: "Sans colorant", SANS_AROME: "Sans arôme",
      };
      const mapBack = (arr: string[]) =>
        (arr || []).map((val) => reverseMapping[val] || val);

      const mergedClient = {
        ...user,
        ...(user.client ?? {}),
        preferences: mapBack(
          user.client?.preferencesAlimentaires ?? user.preferencesAlimentaires ?? []
        ),
        allergies: mapBack(user.client?.allergies ?? user.allergies ?? []),
      };
      setClient(mergedClient);
      setUtilisateur(user);
      setEmploye(user.employe ?? null);
    } catch (err) {
      console.warn("[Auth] refreshClient failed:", err);
    }
  }, []);

  // ─────────────────────────────────────────────
  // UPDATE USER (IMPORTANT FIX FOR YOUR ISSUE)
  // ─────────────────────────────────────────────

  const updateUser = async (data: any) => {
    try {
      await usersApi.updateProfile(data);

      const refreshed = await usersApi.getMe();
      const user = refreshed.data ?? refreshed;

      setUtilisateur(user);

      const reverseMapping: Record<string, string> = {
        GLUTEN: "Gluten",
        LAIT: "Lactose",
        SUCRE: "Sucre",
        NOIX: "Noix",
        SOJA: "Soja",
        POISSON: "Poisson",
        BIO: "Bio",
        VEGETARIEN: "Végétarien",
        VEGAN: "Vegan",
        SANS_COLORANT: "Sans colorant",
        SANS_AROME: "Sans arôme",
      };
      const mapBack = (arr: string[]) =>
        (arr || []).map((val) => reverseMapping[val] || val);

      const mergedClient = {
        ...user,
        ...(user.client ?? {}),
        preferences: mapBack(
          user.client?.preferencesAlimentaires ??
          user.preferencesAlimentaires ??
          [],
        ),
        allergies: mapBack(user.client?.allergies ?? user.allergies ?? []),
      };
      setClient(mergedClient);
      setEmploye(user.employe ?? null);

      return { data: user };
    } catch (err: any) {
      return { error: err?.response?.data?.message };
    }
  };

  const updatePreferences = async (
    status: string,
    allergies: string[],
    preferences: string[],
  ) => {
    try {
      // Map frontend strings to backend enums
      const mapping: Record<string, string> = {
        Gluten: "GLUTEN",
        Lactose: "LAIT",
        Sucre: "SUCRE",
        Noix: "NOIX",
        Soja: "SOJA",
        Poisson: "POISSON",
        Bio: "BIO",
        Végétarien: "VEGETARIEN",
        Vegan: "VEGAN",
        "Sans colorant": "SANS_COLORANT",
        "Sans arôme": "SANS_AROME",
      };

      const mappedAllergies = allergies.map(
        (a) => mapping[a] || a.toUpperCase().replace(/\s+/g, "_"),
      );
      const mappedPreferences = preferences.map(
        (p) => mapping[p] || p.toUpperCase().replace(/\s+/g, "_"),
      );

      await usersApi.updateProfile({
        allergies: mappedAllergies as any,
        preferencesAlimentaires: mappedPreferences as any,
      });

      const refreshed = await usersApi.getMe();
      const user = refreshed.data ?? refreshed;

      setUtilisateur(user);

      const reverseMapping: Record<string, string> = {
        GLUTEN: "Gluten",
        LAIT: "Lactose",
        SUCRE: "Sucre",
        NOIX: "Noix",
        SOJA: "Soja",
        POISSON: "Poisson",
        BIO: "Bio",
        VEGETARIEN: "Végétarien",
        VEGAN: "Vegan",
        SANS_COLORANT: "Sans colorant",
        SANS_AROME: "Sans arôme",
      };
      const mapBack = (arr: string[]) =>
        (arr || []).map((val) => reverseMapping[val] || val);

      const mergedClient = {
        ...user,
        ...(user.client ?? {}),
        preferences: mapBack(
          user.client?.preferencesAlimentaires ??
          user.preferencesAlimentaires ??
          [],
        ),
        allergies: mapBack(user.client?.allergies ?? user.allergies ?? []),
      };
      setClient(mergedClient);
      setEmploye(user.employe ?? null);

      return { ok: true };
    } catch (err: any) {
      return { error: err?.response?.data?.message ?? "Update failed" };
    }
  };

  // ─────────────────────────────────────────────
  // TOGGLE FAVORITE
  // ─────────────────────────────────────────────

  const toggleFavorite = async (product: { id: any }) => {
    if (!client) return;

    const productId = String(product.id);

    const currentFavoris: any[] = client.favoris ?? [];

    const isFav = currentFavoris.some(
      (f: any) => String(f.idProduit ?? f.id) === productId,
    );

    try {
      if (isFav) {
        await usersApi.removeFavori(productId);

        setClient((prev: any) => ({
          ...prev,
          favoris: currentFavoris.filter(
            (f: any) => String(f.idProduit ?? f.id) !== productId,
          ),
        }));
      } else {
        await usersApi.addFavori(productId);

        setClient((prev: any) => ({
          ...prev,
          favoris: [...currentFavoris, { idProduit: productId }],
        }));
      }
    } catch (err) {
      console.error("[Auth] toggleFavorite error", err);
    }
  };

  // ─────────────────────────────────────────────
  // RATE PRODUCT
  // ─────────────────────────────────────────────

  const rateProduct = async (productId: any, note: number) => {
    const id = String(productId);
    // Optimistic update — reflects immediately in the UI
    setUserRatings((prev) => ({ ...prev, [id]: note }));
    try {
      await productsApi.rate(id, note);
    } catch (err) {
      // Roll back on failure
      setUserRatings((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      console.error("[Auth] rateProduct error", err);
    }
  };
  // ─────────────────────────────────────────────────────────────
  // PROVIDER VALUE
  // ─────────────────────────────────────────────────────────────

  return (
    <AuthContext.Provider
      value={{
        isLoading,
        isAuthenticated,
        role,
        userId,

        signIn,
        signUp,
        qrLogin,
        signOut,

        client,
        employe,
        utilisateur,

        updateUser,
        updatePreferences,
        toggleFavorite,
        rateProduct,
        userRatings,
        walletBalance: client?.solde ?? 0,
        walletPoints: client?.points ?? 0,
        points: client?.points ?? 0,
        refreshClient,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ─────────────────────────────────────────────────────────────
// HOOK
// ─────────────────────────────────────────────────────────────

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}