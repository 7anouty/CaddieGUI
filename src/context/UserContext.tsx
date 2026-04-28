import {
  Alergene,
  Client,
  Coupon,
  Employe,
  ListeAchat,
  MethodeDePaiement,
  PreferenceAlimentaire,
  Recu,
  Utilisateur,
  CartePaiement,
} from "@/interfaces/interfaces";
import { usersApi } from "@/src/api/users";
import { MOCK_PURCHASE_HISTORY, MOCK_SHOPPING_LISTS } from "@/src/data/mockUserData";
import * as SecureStore from "expo-secure-store";
import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

type SessionStockee =
  | { type: "client"; client: Client }
  | { type: "employe"; employe: Employe };

export type UserContextType = {
  client: Client | null;
  employe: Employe | null;
  utilisateur: Client | Employe | null;
  updateUser: (
    data: Partial<Pick<Client, "nom" | "prenom" | "email" | "numTelephone">>,
  ) => Promise<{ error?: string }>;
  updatePreferences: (
    status: "wait" | "skip-phone" | "skip-cart" | "done",
    allergies?: Alergene[],
    preferences?: PreferenceAlimentaire[],
  ) => Promise<{ error?: string }>;
  updateShoppingLists: (lists: ListeAchat[]) => Promise<void>;
  toggleFavorite: (product: {
    id: number;
    [key: string]: unknown;
  }) => Promise<void>;
  addPurchaseRecord: (record: Recu) => Promise<void>;
  updatePaymentMethod: (method: MethodeDePaiement) => Promise<void>;
  updateCartePaiement: (carte: CartePaiement | null) => Promise<void>;
  rateProduct: (productId: string, rating: number) => Promise<void>;
  addPoints: (amount: number) => Promise<void>;
  topUpWallet: (amount: number) => Promise<void>;
};

// ─── Constantes ───────────────────────────────────────────────────────────────

const SESSION_KEY = "caddie_session";
const TOKEN_KEY = "caddie_token";

export const UserCtx = createContext<UserContextType | null>(null);

// ─── Helpers ──────────────────────────────────────────────────────────────────

function construireBaseUtilisateur(
  override: Partial<Utilisateur> & { username: string },
  role: "client" | "employe",
): Utilisateur {
  return {
    idUtilisateur: override.idUtilisateur ?? `u_${Date.now()}`,
    nom: override.nom ?? "",
    prenom: override.prenom ?? "",
    points: override.points ?? 0,
    email: override.email ?? "",
    numTelephone: override.numTelephone ?? "",
    username: override.username,
    password: "",
    role,
    createdAt: override.createdAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function construireClient(base: Utilisateur, extra?: Partial<Client>): Client {
  return {
    ...base,
    idClient: extra?.idClient ?? `c_${Date.now()}`,
    points: base.points ?? 0,
    listeAchats: extra?.listeAchats ?? MOCK_SHOPPING_LISTS,
    preferences: extra?.preferences ?? [],
    allergies: extra?.allergies ?? [],
    favoris: extra?.favoris ?? [],
    Coupons: extra?.Coupons ?? [],
    purchaseHistory: extra?.purchaseHistory ?? MOCK_PURCHASE_HISTORY,
    walletBalance: extra?.walletBalance ?? 2500, // Default for demo
  };
}

function construireEmploye(
  base: Utilisateur,
  extra: Partial<Employe>,
): Employe {
  return {
    ...base,
    idEmploye: extra?.idEmploye ?? `e_${Date.now()}`,
    poste: extra?.poste ?? "Caissier",
  };
}

// ─── Provider ─────────────────────────────────────────────────────────────────

export function UserProvider({
  children,
  isAuthenticated,
  isOfflineDemo,
  userId,
  role,
  isTablet,
}: {
  children: ReactNode;
  isAuthenticated: boolean;
  /** Skip `/users/me` and use only SecureStore session (offline demo). */
  isOfflineDemo: boolean;
  userId: string | null;
  role: "client" | "employe" | null;
  isTablet?: boolean;
}) {
  const [client, setClient] = useState<Client | null>(null);
  const [employe, setEmploye] = useState<Employe | null>(null);
  const prevAuthRef = useRef(false);

  // Fetch user profile when auth state changes to authenticated
  useEffect(() => {
    if (isAuthenticated && userId && !prevAuthRef.current) {
      (async () => {
        try {
          // Restore cached session first for fast startup
          const raw = await SecureStore.getItemAsync(SESSION_KEY);
          if (raw) {
            try {
              const session: SessionStockee = JSON.parse(raw);
              if (session.type === "client") setClient(session.client);
              else if (session.type === "employe") setEmploye(session.employe);
            } catch {
              // Corrupt session -- will be rebuilt from API
            }
          }

          if (!isOfflineDemo) {
            // Fetch fresh profile from backend
            const freshUser = (await usersApi.getMe()) as unknown as Record<
              string,
              unknown
            >;
            if (freshUser) {
              const backendRole = freshUser.role as string;
              const isEmploye =
                backendRole === "EMPLOYE" || backendRole === "GERANT";
              const base = construireBaseUtilisateur(
                {
                  idUtilisateur: String(
                    freshUser.id ?? freshUser.idUtilisateur ?? "",
                  ),
                  nom: (freshUser.nom as string) ?? "",
                  prenom: (freshUser.prenom as string) ?? "",
                  points: (freshUser.points as number) ?? 0,
                  email: (freshUser.email as string) ?? "",
                  numTelephone: (freshUser.numTelephone as string) ?? "",
                  username: (freshUser.username as string) ?? "",
                  createdAt: freshUser.createdAt as string,
                },
                isEmploye ? "employe" : "client",
              );

              if (isEmploye) {
                const emp = construireEmploye(
                  base,
                  freshUser as Partial<Employe>,
                );
                const freshSession: SessionStockee = {
                  type: "employe",
                  employe: emp,
                };
                await SecureStore.setItemAsync(
                  SESSION_KEY,
                  JSON.stringify(freshSession),
                );
                setClient(null);
                setEmploye(emp);
              } else {
                const cli = construireClient(
                  base,
                  freshUser as Partial<Client>,
                );
                const freshSession: SessionStockee = {
                  type: "client",
                  client: cli,
                };
                if (!isTablet) {
                  await SecureStore.setItemAsync(
                    SESSION_KEY,
                    JSON.stringify(freshSession),
                  );
                }
                setEmploye(null);
                setClient(cli);
              }
            }
          }
        } catch {
          // Network error -- keep stale cached session
        }
      })();
    }

    if (!isAuthenticated) {
      setClient(null);
      setEmploye(null);
    }

    prevAuthRef.current = isAuthenticated;
  }, [isAuthenticated, isOfflineDemo, userId, role]);

  // ── Persist + update state ────────────────────────────────────────────────

  const majClient = useCallback(async (updatedClient: Client) => {
    if (!isTablet) {
      const session: SessionStockee = { type: "client", client: updatedClient };
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
    }
    setClient(updatedClient);
  }, [isTablet]);

  // ── Update profile ────────────────────────────────────────────────────────

  const updateUser = useCallback(
    async (
      data: Partial<Pick<Client, "nom" | "prenom" | "email" | "numTelephone">>,
    ): Promise<{ error?: string }> => {
      if (!client) return { error: "Utilisateur non connect\u00e9." };

      const PHONE_RE = /^0[567][0-9]{8}$/;
      if (data.numTelephone && !PHONE_RE.test(data.numTelephone.trim()))
        return { error: "Num\u00e9ro de t\u00e9l\u00e9phone invalide." };

      await majClient({
        ...client,
        ...data,
        updatedAt: new Date().toISOString(),
      });
      return {};
    },
    [client, majClient],
  );

  // ── Preferences ───────────────────────────────────────────────────────────

  const updatePreferences = useCallback(
    async (
      status: "wait" | "skip-phone" | "skip-cart" | "done",
      allergies?: Alergene[],
      preferences?: PreferenceAlimentaire[],
    ): Promise<{ error?: string }> => {
      if (!client) return { error: "Utilisateur non connect\u00e9." };
      await majClient({
        ...client,
        preferencesStatus: status,
        ...(allergies !== undefined && { allergies }),
        ...(preferences !== undefined && { preferences }),
        updatedAt: new Date().toISOString(),
      } as Client);
      return {};
    },
    [client, majClient],
  );

  // ── Shopping lists ────────────────────────────────────────────────────────

  const updateShoppingLists = useCallback(
    async (lists: ListeAchat[]): Promise<void> => {
      if (!client) return;
      await majClient({
        ...client,
        listeAchats: lists,
        updatedAt: new Date().toISOString(),
      });
    },
    [client, majClient],
  );

  // ── Favorites ─────────────────────────────────────────────────────────────

  const toggleFavorite = useCallback(
    async (fav: { id: number; [key: string]: unknown }): Promise<void> => {
      if (!client) return;
      const current = client.favoris ?? [];
      const exists = current.find(
        (f) => (f as { id?: number }).idProduit === fav.id,
      );
      const updatedFavs = exists
        ? current.filter((f) => (f as { id?: number }).idProduit !== fav.id)
        : [...current, fav as unknown as Client["favoris"][0]];
      await majClient({
        ...client,
        favoris: updatedFavs,
        updatedAt: new Date().toISOString(),
      });
    },
    [client, majClient],
  );

  // ── Purchase history ──────────────────────────────────────────────────────

  const addPurchaseRecord = useCallback(
    async (record: Recu): Promise<void> => {
      if (!client) return;
      const updatedHistory = [record, ...(client.purchaseHistory ?? [])];
      const updatedCoupons = record.codeCoupon
        ? (client.Coupons ?? []).map((c: Coupon) =>
            c.code === record.codeCoupon
              ? {
                  ...c,
                  status: "used" as const,
                  usedAt: new Date().toISOString(),
                }
              : c,
          )
        : (client.Coupons ?? []);

      await majClient({
        ...client,
        purchaseHistory: updatedHistory,
        points: (client.points ?? 0) + (record.pointsGagnes ?? 0),
        Coupons: updatedCoupons,
        updatedAt: new Date().toISOString(),
      });
    },
    [client, majClient],
  );

  // ── Payment method ────────────────────────────────────────────────────────
  
  const updateCartePaiement = useCallback(
    async (carte: CartePaiement | null): Promise<void> => {
      if (!client) return;
      await majClient({
        ...client,
        cartePaiement: carte === null ? undefined : carte,
        updatedAt: new Date().toISOString(),
      });
    },
    [client, majClient],
  );

  const updatePaymentMethod = useCallback(
    async (method: MethodeDePaiement): Promise<void> => {
      if (!client) return;
      await majClient({
        ...client,
        methodePaiement: method,
        updatedAt: new Date().toISOString(),
      });
    },
    [client, majClient],
  );

  // ── Product ratings ───────────────────────────────────────────────────────

  const rateProduct = useCallback(
    async (productId: string, rating: number): Promise<void> => {
      if (!client) return;
      const currentRatings = client.avis ?? {};
      await majClient({
        ...client,
        avis: { ...currentRatings, [productId]: rating },
        updatedAt: new Date().toISOString(),
      } as Client);
    },
    [client, majClient],
  );

  const addPoints = useCallback(
    async (amount: number): Promise<void> => {
      if (!client) return;
      await majClient({
        ...client,
        points: (client.points ?? 0) + amount,
        updatedAt: new Date().toISOString(),
      });
    },
    [client, majClient],
  );

  const topUpWallet = useCallback(
    async (amount: number): Promise<void> => {
      if (!client) return;
      await majClient({
        ...client,
        walletBalance: (client.walletBalance ?? 0) + amount,
        updatedAt: new Date().toISOString(),
      });
    },
    [client, majClient],
  );

  // ── Expose ────────────────────────────────────────────────────────────────

  const utilisateur: Client | Employe | null = client ?? employe;

  return (
    <UserCtx.Provider
      value={{
        client,
        employe,
        utilisateur,
        updateUser,
        updatePreferences,
        updateShoppingLists,
        toggleFavorite,
        addPurchaseRecord,
        updatePaymentMethod,
        updateCartePaiement,
        rateProduct,
        addPoints,
        topUpWallet,
      }}
    >
      {children}
    </UserCtx.Provider>
  );
}

export function useUserContext() {
  const ctx = useContext(UserCtx);
  if (!ctx)
    throw new Error("useUserContext doit etre utilise dans un UserProvider");
  return ctx;
}
