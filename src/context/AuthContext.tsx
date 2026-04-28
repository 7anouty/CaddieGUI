import { authApi } from "@/src/api/auth";
import {
  buildDemoSession,
  DEMO_MODE_KEY,
  SESSION_KEY as DEMO_SESSION_KEY,
  matchOfflineDemo,
  userIdFromDemoSession,
} from "@/src/config/offlineDemo";
import { showError } from "@/src/utils/toast";
import * as SecureStore from "expo-secure-store";
import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { Platform } from "react-native";
import { LoyaltyCtx } from "./LoyaltyContext";
import { UserCtx } from "./UserContext";

// ─── Types ────────────────────────────────────────────────────────────────────

type AuthContextType = {
  isLoading: boolean;
  isAuthenticated: boolean;
  isOfflineDemo: boolean;
  role: "client" | "employe" | null;
  userId: string | null;
  signIn: (
    username: string,
    password: string,
  ) => Promise<{ error?: string; role?: "client" | "employe" }>;
  signUp: (data: {
    username: string;
    password: string;
    firstName: string;
    lastName: string;
    phone: string;
    email: string;
  }) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
};

// ─── Constantes ───────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextType | null>(null);
const TOKEN_KEY = "caddie_token";
const REFRESH_TOKEN_KEY = "caddie_refresh_token";
const SESSION_KEY = "caddie_session";

export const USERNAME_RE = /^[a-zA-Z][a-zA-Z0-9_-]{2,19}$/;
export const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d).{6,}$/;
export const PHONE_RE = /^0[567][0-9]{8}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ─── Provider ─────────────────────────────────────────────────────────────────

export function AuthProvider({ children, isTablet }: { children: ReactNode; isTablet?: boolean }) {
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isOfflineDemo, setIsOfflineDemo] = useState(false);
  const [role, setRole] = useState<"client" | "employe" | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  // Restore session on startup
  useEffect(() => {
    (async () => {
      try {
        const demoFlag = await SecureStore.getItemAsync(DEMO_MODE_KEY);
        if (demoFlag === "1") {
          const raw = await SecureStore.getItemAsync(DEMO_SESSION_KEY);
          if (raw) {
            try {
              const session = JSON.parse(raw) as {
                type?: string;
                client?: { idUtilisateur?: string };
                employe?: { idUtilisateur?: string };
              };
              if (session.type === "client" && session.client) {
                setUserId(
                  String(session.client.idUtilisateur ?? "offline-demo-client"),
                );
                setRole("client");
                setIsOfflineDemo(true);
                setIsAuthenticated(true);
              } else if (session.type === "employe" && session.employe) {
                setUserId(
                  String(session.employe.idUtilisateur ?? "offline-demo-staff"),
                );
                setRole("employe");
                setIsOfflineDemo(true);
                setIsAuthenticated(true);
              }
            } catch {
              await SecureStore.deleteItemAsync(DEMO_MODE_KEY);
              await SecureStore.deleteItemAsync(DEMO_SESSION_KEY);
            }
          }
        } else {
          const token = await SecureStore.getItemAsync(TOKEN_KEY);
          if (token) {
            // Validate token with backend
            try {
              // NOTE: response interceptor unwraps envelope, so result is raw data
              const freshUser = (await authApi.getMe()) as unknown as Record<
                string,
                unknown
              >;
              if (freshUser) {
                const backendRole = freshUser.role as string;
                const isEmploye =
                  backendRole === "EMPLOYE" || backendRole === "GERANT";
                setUserId(
                  String(freshUser.id ?? freshUser.idUtilisateur ?? ""),
                );
                setRole(isEmploye ? "employe" : "client");
                setIsAuthenticated(true);
              }
            } catch {
              // Token expired or network error -- check for cached session
              const raw = await SecureStore.getItemAsync(SESSION_KEY);
              if (raw) {
                try {
                  const session = JSON.parse(raw) as { type: string };
                  setRole(session.type === "employe" ? "employe" : "client");
                  setIsAuthenticated(true);
                } catch {
                  showError(
                    "Session",
                    "Session locale corrompue. Veuillez vous reconnecter.",
                  );
                  await SecureStore.deleteItemAsync(SESSION_KEY);
                }
              }
            }
          }
        }
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  // ── Sign in ───────────────────────────────────────────────────────────────

  const signIn = async (
    username: string,
    password: string,
  ): Promise<{ error?: string; role?: "client" | "employe" }> => {
    if (!username.trim() || !password.trim())
      return { error: "Veuillez remplir tous les champs." };

    if (!USERNAME_RE.test(username.trim()))
      return { error: "Nom d'utilisateur invalide." };

    if (!PASSWORD_RE.test(password)) return { error: "Mot de passe invalide." };

    const offlineRole = matchOfflineDemo(username.trim(), password);
    if (offlineRole) {
      const session = buildDemoSession(offlineRole);
      const resolvedUserId = userIdFromDemoSession(session);
      const resolvedRole = offlineRole === "employe" ? "employe" : "client";

      await SecureStore.setItemAsync(DEMO_MODE_KEY, "1");
      await SecureStore.setItemAsync(DEMO_SESSION_KEY, JSON.stringify(session));
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);

      setUserId(resolvedUserId);
      setRole(resolvedRole);
      setIsOfflineDemo(true);
      setIsAuthenticated(true);

      return { role: resolvedRole };
    }

    try {
      // NOTE: response interceptor unwraps envelope, so result is raw data
      const res = (await authApi.login(
        username.trim(),
        password,
      )) as unknown as Record<string, unknown>;
      const user = res.user as Record<string, unknown>;
      const accessToken = res.accessToken as string;
      const refreshToken = res.refreshToken as string | undefined;

      // Store tokens -- only if not a client on a tablet (ephemeral session)
      const isTablet = Platform.OS !== "web" && (Platform.isPad || Platform.OS === "android"); // Simple check or use a prop
      // Wait, I can't easily get isTablet here without hooks. 
      // I'll use a more direct check or rely on the fact that for clients in cart mode, 
      // we want them forgotten.
      
      const shouldPersist = resolvedRole !== "client" || Platform.OS === "web"; // For now, let's say clients are always ephemeral if they log in via this path?
      // No, that's too broad.
      
      const isEmploye = user.role === "EMPLOYE" || user.role === "GERANT";
      const resolvedRole = isEmploye ? "employe" : "client";
      const resolvedUserId = String(user.id ?? user.idUtilisateur ?? "");

      if (resolvedRole === "client" && isTablet) {
        // Ephemeral session for clients in cart mode
        await SecureStore.deleteItemAsync(TOKEN_KEY);
        await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
      } else {
        await SecureStore.setItemAsync(TOKEN_KEY, accessToken);
        if (refreshToken) {
          await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
        }
      }

      setUserId(resolvedUserId);
      setRole(resolvedRole);
      setIsOfflineDemo(false);
      await SecureStore.deleteItemAsync(DEMO_MODE_KEY);
      setIsAuthenticated(true);

      return { role: resolvedRole };
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      return {
        error: axiosErr.response?.data?.message ?? "Connexion echouee.",
      };
    }
  };

  // ── Sign up (clients only) ────────────────────────────────────────────────

  const signUp = async (data: {
    username: string;
    password: string;
    firstName: string;
    lastName: string;
    phone: string;
    email: string;
  }): Promise<{ error?: string }> => {
    const { username, password, firstName, lastName, phone, email } = data;

    if (
      !username.trim() ||
      !password.trim() ||
      !firstName.trim() ||
      !lastName.trim() ||
      !phone.trim() ||
      !email.trim()
    )
      return { error: "Veuillez remplir tous les champs." };

    if (!USERNAME_RE.test(username.trim()))
      return {
        error:
          "Nom d'utilisateur invalide (3-20 caract\u00e8res, commence par une lettre).",
      };

    if (!PASSWORD_RE.test(password))
      return {
        error:
          "Mot de passe invalide (min 6 caract\u00e8res, une lettre et un chiffre requis).",
      };

    if (!PHONE_RE.test(phone.trim()))
      return { error: "Num\u00e9ro de t\u00e9l\u00e9phone invalide." };

    try {
      await authApi.register({
        username: username.trim(),
        password: password.trim(),
        prenom: firstName.trim(),
        nom: lastName.trim(),
        numTelephone: phone.trim(),
        email: email.trim(),
      });

      // Auto-login after successful registration
      return await signIn(username, password);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      return {
        error: axiosErr.response?.data?.message ?? "Inscription echouee.",
      };
    }
  };

  // ── Sign out ──────────────────────────────────────────────────────────────

  const signOut = async () => {
    // Best-effort backend logout
    authApi.logout().catch(() => { });
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    await SecureStore.deleteItemAsync(SESSION_KEY);
    await SecureStore.deleteItemAsync(DEMO_MODE_KEY);
    setIsAuthenticated(false);
    setIsOfflineDemo(false);
    setRole(null);
    setUserId(null);
  };

  return (
    <AuthContext.Provider
      value={{
        isLoading,
        isAuthenticated,
        isOfflineDemo,
        role,
        userId,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hooks ──────────────────────────────────────────────────────────────────

// Auth-only hook for new code
export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx)
    throw new Error("useAuthContext doit etre utilise dans un AuthProvider");
  return ctx;
}

// Backward-compatible adapter: re-exports user + loyalty fields so 30+ existing screens keep working
export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth)
    throw new Error("useAuth doit \u00eatre utilis\u00e9 dans un AuthProvider");

  const userCtx = useContext(UserCtx);
  const loyaltyCtx = useContext(LoyaltyCtx);

  return {
    ...auth,
    // User fields
    client: userCtx?.client ?? null,
    employe: userCtx?.employe ?? null,
    utilisateur: userCtx?.utilisateur ?? null,
    user: userCtx?.utilisateur ?? null,
    updateUser: userCtx?.updateUser ?? (async () => ({ error: "Not ready" })),
    updatePreferences:
      userCtx?.updatePreferences ?? (async () => ({ error: "Not ready" })),
    updateShoppingLists: userCtx?.updateShoppingLists ?? (async () => { }),
    toggleFavorite: userCtx?.toggleFavorite ?? (async () => { }),
    rateProduct: userCtx?.rateProduct ?? (async () => { }),
    updatePaymentMethod: userCtx?.updatePaymentMethod ?? (async () => { }),
    updateCartePaiement: userCtx?.updateCartePaiement ?? (async () => { }),
    walletBalance: userCtx?.client?.walletBalance ?? 0,
    topUpWallet: userCtx?.topUpWallet ?? (async () => { }),
    // Loyalty fields
    points: userCtx?.client?.points ?? 0,
    addPoints: userCtx?.addPoints ?? (async () => { }),
    redeemReward:
      loyaltyCtx?.redeemReward ?? (async () => ({ error: "Not ready" })),
    // Legacy alias -- screens still destructuring redeemPoints get a no-op
    redeemPoints: async () => ({ error: "Use redeemReward(rewardId) instead" }),
    addPurchaseRecord: loyaltyCtx?.addPurchaseRecord ?? (async () => { }),
  };
}
