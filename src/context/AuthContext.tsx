import { authApi } from "@/src/api/auth";
import { showError } from "@/src/utils/toast";
import * as SecureStore from "expo-secure-store";
import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { LoyaltyCtx } from "./LoyaltyContext";
import { UserCtx } from "./UserContext";

// ─── Types ────────────────────────────────────────────────────────────────────

type AuthContextType = {
  isLoading: boolean;
  isAuthenticated: boolean;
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
  const [role, setRole] = useState<"client" | "employe" | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  // Restore session on startup
  useEffect(() => {
    (async () => {
      try {
        const token = await SecureStore.getItemAsync(TOKEN_KEY);
        if (token) {
          try {
            console.debug("[AuthContext] Restoring session — validating token with /auth/me");
            const freshUser = (await authApi.getMe()) as unknown as Record<string, unknown>;
            if (freshUser) {
              const backendRole = freshUser.role as string;
              const isEmploye = backendRole === "EMPLOYE" || backendRole === "GERANT";
              setUserId(String(freshUser.idUtilisateur ?? freshUser.id ?? ""));
              setRole(isEmploye ? "employe" : "client");
              setIsAuthenticated(true);
              console.debug("[AuthContext] Session restored — role:", backendRole);
            }
          } catch {
            // Token expired or network error — check for cached session
            const raw = await SecureStore.getItemAsync(SESSION_KEY);
            if (raw) {
              try {
                const session = JSON.parse(raw) as { type: string };
                setRole(session.type === "employe" ? "employe" : "client");
                setIsAuthenticated(true);
                console.debug("[AuthContext] Session restored from cache");
              } catch {
                showError("Session", "Session locale corrompue. Veuillez vous reconnecter.");
                await SecureStore.deleteItemAsync(SESSION_KEY);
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

    if (!PASSWORD_RE.test(password))
      return { error: "Mot de passe invalide." };

    try {
      console.debug("[AuthContext] POST /auth/login — username:", username.trim());

      const res = (await authApi.login(
        username.trim(),
        password,
      )) as unknown as {
        user: { idUtilisateur?: string; id?: string; role: string };
        accessToken: string;
        refreshToken?: string;
      };

      console.debug("[AuthContext] Login response — role:", res.user.role);

      const isEmploye = res.user.role === "EMPLOYE" || res.user.role === "GERANT";
      const resolvedRole: "client" | "employe" = isEmploye ? "employe" : "client";
      const resolvedUserId = String(res.user.idUtilisateur ?? res.user.id ?? "");

      if (!isTablet) {
        await SecureStore.setItemAsync(TOKEN_KEY, res.accessToken);
        if (res.refreshToken) {
          await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, res.refreshToken);
        }
      }

      setUserId(resolvedUserId);
      setRole(resolvedRole);
      setIsAuthenticated(true);

      console.debug("[AuthContext] Authenticated — userId:", resolvedUserId, "| role:", resolvedRole);

      return { role: resolvedRole };
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string }; status?: number }; message?: string; code?: string };
      const isNetworkError = !axiosErr.response;
      console.error(
        '[AuthContext] Login failed —',
        isNetworkError
          ? `NETWORK ERROR | code: ${axiosErr.code} | message: ${axiosErr.message}`
          : `status: ${axiosErr.response?.status} | message: ${axiosErr.response?.data?.message}`
      );
      return {
        error: isNetworkError
          ? `Impossible de joindre le serveur. Vérifiez votre connexion.`
          : axiosErr.response?.data?.message ?? "Connexion échouée.",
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

    if (!username.trim() || !password.trim() || !firstName.trim() || !lastName.trim() || !phone.trim() || !email.trim())
      return { error: "Veuillez remplir tous les champs." };

    if (!USERNAME_RE.test(username.trim()))
      return { error: "Nom d'utilisateur invalide (3-20 caractères, commence par une lettre)." };

    if (!PASSWORD_RE.test(password))
      return { error: "Mot de passe invalide (min 6 caractères, une lettre et un chiffre requis)." };

    if (!PHONE_RE.test(phone.trim()))
      return { error: "Numéro de téléphone invalide." };

    if (!EMAIL_RE.test(email.trim()))
      return { error: "Adresse e-mail invalide." };

    try {
      console.debug("[AuthContext] POST /auth/register — username:", username.trim());
      await authApi.register({
        username: username.trim(),
        password: password.trim(),
        prenom: firstName.trim(),
        nom: lastName.trim(),
        numTelephone: phone.trim(),
        email: email.trim(),
      });
      console.debug("[AuthContext] Registration successful — auto-signing in");
      return await signIn(username, password);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      return {
        error: axiosErr.response?.data?.message ?? "Inscription échouée.",
      };
    }
  };

  // ── Sign out ──────────────────────────────────────────────────────────────

  const signOut = async () => {
    console.debug("[AuthContext] Signing out");
    authApi.logout().catch(() => { });
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    await SecureStore.deleteItemAsync(SESSION_KEY);
    setIsAuthenticated(false);
    setRole(null);
    setUserId(null);
  };

  return (
    <AuthContext.Provider
      value={{
        isLoading,
        isAuthenticated,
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

// ─── Hooks ────────────────────────────────────────────────────────────────────

export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx)
    throw new Error("useAuthContext doit etre utilise dans un AuthProvider");
  return ctx;
}

// Backward-compatible useAuth — merges user + loyalty fields so existing screens keep working
export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth)
    throw new Error("useAuth doit être utilisé dans un AuthProvider");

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
    updatePreferences: userCtx?.updatePreferences ?? (async () => ({ error: "Not ready" })),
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
    redeemReward: loyaltyCtx?.redeemReward ?? (async () => ({ error: "Not ready" })),
    redeemPoints: async () => ({ error: "Use redeemReward(rewardId) instead" }),
    addPurchaseRecord: loyaltyCtx?.addPurchaseRecord ?? (async () => { }),
  };
}