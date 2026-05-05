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
import { walkoutSocket } from "../services/socket/walkoutSocket";
import { usersApi } from "../api/users";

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
    firstName: string;
    lastName: string;
    phone: string;
    email: string;
  }) => Promise<{ error?: string }>;

  signOut: () => Promise<void>;

  // 👇 important: you were missing login/update functions in type
  client: any | null;
  employe: any | null;
  utilisateur: any | null;

  updateUser: (data: any) => Promise<any>;
  updatePreferences: (a: any, b: any, c: any) => Promise<any>;

  walletBalance: number;
  walletPoints: number;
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [role, setRole] = useState<Role | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  // cached user (VERY IMPORTANT for your UI refresh issue)
  const [client, setClient] = useState<any>(null);
  const [employe, setEmploye] = useState<any>(null);
  const [utilisateur, setUtilisateur] = useState<any>(null);

  // ─────────────────────────────────────────────
  // LOAD SESSION
  // ─────────────────────────────────────────────

  useEffect(() => {
    (async () => {
      try {
        const token = await SecureStore.getItemAsync(TOKEN_KEY);

        if (token) {
          const me = await authApi.getMe();

          const response = me.data ?? me;
          const user = response.utilisateur;

          setUtilisateur(user);
          setClient(user.client ?? null);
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
      } catch (err) {
        console.log("[Auth] restore failed", err);
        const raw = await SecureStore.getItemAsync(SESSION_KEY);

        if (raw) {
          const session = JSON.parse(raw);
          setRole(session.type);
          setIsAuthenticated(true);
        }
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  // ─────────────────────────────────────────────
  // SIGN IN
  // ─────────────────────────────────────────────

  const signIn = async (username: string, password: string) => {
    try {
      const res = await authApi.login(username, password);

      const data = res.data ?? res;

      const user = data.user;
      const token = data.accessToken;

      const resolvedRole: Role =
        user.role === "EMPLOYE" || user.role === "GERANT"
          ? "employe"
          : "client";

      setUserId(user.idUtilisateur);
      setRole(resolvedRole);
      setIsAuthenticated(true);

      setUtilisateur(user);
      setClient(user.client ?? null);
      setEmploye(user.employe ?? null);
      await SecureStore.setItemAsync(TOKEN_KEY, token);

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
      return {
        error: err?.response?.data?.message ?? "Signup failed",
      };
    }
  };

  // ─────────────────────────────────────────────
  // SIGN OUT
  // ─────────────────────────────────────────────

  const signOut = async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    await SecureStore.deleteItemAsync(SESSION_KEY);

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
      setClient(user.client ?? null);
      setEmploye(user.employe ?? null);

      return { data: user };
    } catch (err: any) {
      return { error: err?.response?.data?.message };
    }
  };

  const updatePreferences = async (_: any, __: any, ___: any) => {
    return { ok: true };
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
        signOut,

        client,
        employe,
        utilisateur,

        updateUser,
        updatePreferences,
        walletBalance: client?.solde ?? 0,
        walletPoints: client?.solde ?? 0,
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
