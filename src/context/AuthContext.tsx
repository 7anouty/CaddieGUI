import { authApi } from "@/src/api/auth";
import { iotApi } from "@/src/api/iot";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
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
  savePanierId,
  setAuthToken,
  setCaddieSession,
  setRefreshToken,
  setTokensMemoryOnly,
} from "../api/client";
import { productsApi } from "../api/products";
import { recommandationsApi } from "../api/recommandations";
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
  user: any | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  role: Role | null;
  userId: string | null;
  initialRecommendations: any;

  signIn: (
    username: string,
    password: string,
    rememberMe?: boolean,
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
  toggleFavorite: (product: { id: any }) => void;
  rateProduct: (productId: any, note: number) => Promise<void>;
  /** Map of productId → user's personal rating (1–5). Populated optimistically on rateProduct. */
  userRatings: Record<string, number>;

  walletBalance: number;
  walletPoints: number;
  points: number;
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
  const [initialRecommendations, setInitialRecommendations] =
    useState<any>(null);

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
  // PUSH NOTIFICATION REGISTRATION
  // ─────────────────────────────────────────────
  const registerForPushNotifications = async () => {
    try {
      if (!Device.isDevice) return; // simulator — skip
      const { status: existing } = await Notifications.getPermissionsAsync();
      let finalStatus = existing;
      if (existing !== "granted") {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      if (finalStatus !== "granted") return; // user denied
      const tokenData = await Notifications.getExpoPushTokenAsync({
        // projectId is read from app.json extra.eas.projectId automatically
        // If you haven't set it yet in app.json, pass it explicitly:
        // projectId: 'YOUR_EAS_PROJECT_ID',
      });
      await authApi.savePushToken(tokenData.data);
    } catch (err) {
      console.warn("[Push] Failed to register push token:", err);
      // Never fail the login flow because of this
    }
  };

  // ─────────────────────────────────────────────
  // SIGN IN
  // ─────────────────────────────────────────────

  const qrLogin = async (qrCode: string, cartDeviceId: string) => {
    try {
      const res = await iotApi.scanQrLogin(qrCode, cartDeviceId);
      const payload = (res as any)?.data ?? res;

      const token = payload.token;
      const panierId = payload.panierId; // ✅ ADD THIS
      const clientId = payload.clientId; // ✅ ADD THIS

      if (!token) {
        throw new Error("No token returned from QR login");
      }

      setTokensMemoryOnly(token, null);
      if (cartDeviceId && panierId) {
        await setCaddieSession({
          idCaddie: cartDeviceId,
          clientId: clientId,
          idPanier: panierId,
          userId: "",
          customerName: "",
          allergies: [],
          token: token,
          createdAt: 0,
          isMemoryOnly: true,
        });
        await savePanierId(panierId);

        console.log("[QR Login] Saved caddie:", cartDeviceId);
        console.log("[QR Login] Saved panier:", panierId);
      }
      // ✅ STORE CADDIE SESSION
      await setCaddieSession({
        idCaddie: cartDeviceId,
        clientId: clientId,
        idPanier: panierId,
        userId: "",
        customerName: "",
        allergies: [],
        token: token,
        createdAt: 0,
        isMemoryOnly: true,
      });

      // ✅ STORE PANIER ID
      await savePanierId(panierId);

      // Fetch authenticated user
      const me = await authApi.getMe();

      const mePayload = me?.data?.data ?? me?.data ?? me;

      const user = mePayload?.utilisateur ?? mePayload?.user ?? mePayload;

      const resolvedRole: Role =
        user.role === "EMPLOYE" || user.role === "GERANT"
          ? "employe"
          : "client";

      const reverseMapping: Record<string, string> = {
        GLUTEN: "Gluten",
        LAIT: "Lactose",
        SUCRE: "Sucre",
        NOIX: "Noix",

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

      // ✅ LOAD RECOMMENDATIONS FOR QR LOGIN
      if (resolvedRole === "client" && user.client?.idClient) {
        try {
          console.debug(
            "[QR Login] Triggering recommendations for:",
            user.client.idClient,
          );

          const recs = await recommandationsApi.triggerOnLogin(
            user.client.idClient,
          );

          const recommendations = recs?.data?.data ?? recs?.data ?? recs;

          console.debug(
            "[QR Login] Recommendations response:",
            recommendations,
          );

          if (recommendations?.scores.productIds?.length) {
            setInitialRecommendations(recommendations);

            console.debug(
              "[QR Login] ✅ Loaded",
              recommendations.productIds.length,
              "recommendations",
            );
          } else {
            console.warn("[QR Login] No recommendation productIds found");
          }
        } catch (recErr) {
          console.warn("[QR Login] Failed to fetch recommendations:", recErr);
        }
      }

      setIsAuthenticated(true);

      walkoutSocket.connect(token);

      if (resolvedRole === "client") {
        registerForPushNotifications().catch(() => {});
      }

      return { role: resolvedRole, user };
    } catch (err: any) {
      console.error("[Auth] QR login error:", err);

      setTokensMemoryOnly(null, null);

      return {
        error: err?.response?.data?.message ?? "QR Login failed",
      };
    }
  };

  const signIn = async (
    username: string,
    password: string,
    rememberMe: boolean = false,
  ) => {
    try {
      const res = await authApi.login(username, password, rememberMe);
      const payload = res.data?.data ?? res.data ?? res;

      const user = payload.user;
      const token = payload.accessToken;
      const refresh = payload.refreshToken ?? null;
      const panierId = payload.panierId; // ✅ NEW: Get panier ID from backend

      const resolvedRole: Role =
        user.role === "EMPLOYE" || user.role === "GERANT"
          ? "employe"
          : "client";

      setUserId(user.idUtilisateur);
      setRole(resolvedRole);
      if (isTablet || resolvedRole === "employe") {
        setTokensMemoryOnly(token, refresh);
      } else {
        setAuthToken(token);
        setRefreshToken(refresh);
      }

      const recommendations = payload.recommendations;
      if (recommendations?.productIds?.length) {
        console.debug(
          "[Auth] ✅ Recommendations from login response:",
          recommendations.productIds.length,
          "products",
        );
        setInitialRecommendations(recommendations);
      } else {
        console.warn("[Auth] No recommendations in login response");
      }

      // ✅ NEW: Save panier ID from login response
      if (panierId) {
        try {
          // ✅ Save panier ID
          await savePanierId(panierId);
          console.log("[Auth] Saved panier ID:", panierId);

          // ✅ ALSO save caddie session (same as qrLogin does)
          await setCaddieSession({
            idCaddie: "cmoa8urxy000434wjtitwr3mj", // Hardcoded caddie
            clientId: user.client?.idClient || "",
            idPanier: panierId,
            userId: user.idUtilisateur,
            customerName: `${user.prenom || ""} ${user.nom || ""}`.trim(),
            allergies: user.client?.allergies || [],
            token: token,
            createdAt: Date.now(),
            isMemoryOnly: !isTablet,
          });

          console.log(
            "[Auth] Saved caddie session for:",
            "cmoa8urxy000434wjtitwr3mj",
          );
        } catch (e) {
          console.warn("[Auth] Failed to save session:", e);
        }
      }

      setIsAuthenticated(true);

      setUtilisateur(user);

      const reverseMapping: Record<string, string> = {
        GLUTEN: "Gluten",
        LAIT: "Lactose",
        SUCRE: "Sucre",
        NOIX: "Noix",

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

      if (resolvedRole === "client") {
        registerForPushNotifications().catch(() => {});
      }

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

  const refreshClient = useCallback(async () => {
    try {
      const refreshed = await usersApi.getMe();
      const user = refreshed.data ?? refreshed;
      if (user) setClient(user);
    } catch {
      /* non-fatal */
    }
  }, []);

  const toggleFavorite = (product: { id: any }) => {
    if (!client) return;

    const productId = String(product.id);
    const currentFavoris: any[] = client.favoris ?? [];
    const isFav = currentFavoris.some(
      (f: any) => String(f.idProduit ?? f.id) === productId,
    );

    // Optimistic update — instant UI
    setClient((prev: any) => ({
      ...prev,
      favoris: isFav
        ? currentFavoris.filter(
            (f: any) => String(f.idProduit ?? f.id) !== productId,
          )
        : [...currentFavoris, { idProduit: productId }],
    }));

    // Sync to backend in background
    (isFav
      ? usersApi.removeFavori(productId)
      : usersApi.addFavori(productId)
    ).catch(() => {
      // Rollback on failure
      setClient((prev: any) => ({ ...prev, favoris: currentFavoris }));
    });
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
        user: utilisateur,
        initialRecommendations,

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
        refreshClient,
        rateProduct,
        userRatings,
        walletBalance: client?.solde ?? 0,
        walletPoints: client?.points ?? 0,
        points: client?.points ?? 0,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    // Component rendered before AuthProvider mounted (e.g. during navigation transitions).
    // Return a safe no-op fallback so the tree doesn't crash.
    return {
      user: null,
      isLoading: true,
      isAuthenticated: false,
      role: null,
      userId: null,
      initialRecommendations: null,
      signIn: async () => ({}),
      signUp: async () => ({}),
      qrLogin: async () => ({}),
      signOut: async () => {},
      client: null,
      employe: null,
      utilisateur: null,
      updateUser: async () => {},
      updatePreferences: async () => {},
      toggleFavorite: () => {},
      rateProduct: async () => {},
      userRatings: {},
      walletBalance: 0,
      walletPoints: 0,
      points: 0,
      refreshClient: async () => {},
    } as AuthContextType;
  }
  return ctx;
}
