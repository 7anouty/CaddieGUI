import { Alergene, CartePaiement, Client, ClientUpdatePayload, Employe, ListeAchat, MethodeDePaiement, PreferenceAlimentaire, Produit, Recu, Utilisateur } from "@/interfaces/interfaces";
import { productsApi } from "@/src/api/products";
import { usersApi } from "@/src/api/users";
import * as SecureStore from "expo-secure-store";
import React, { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";


// ─── Types ────────────────────────────────────────────────────────────────────

type SessionStockee =
  | { type: "client"; client: Client }
  | { type: "employe"; employe: Employe };

export type UserContextType = {
  client: Client | null;
  employe: Employe | null;
  utilisateur: Client | Employe | null;
  updateUser: (
    data: ClientUpdatePayload
  ) => Promise<{ error?: string }>;
  updatePreferences: (
    status: "wait" | "skip-phone" | "skip-cart" | "done",
    allergies?: Alergene[],
    preferences?: PreferenceAlimentaire[],
  ) => Promise<{ error?: string }>;
  updateShoppingLists: (lists: ListeAchat[]) => Promise<void>;
  toggleFavorite: (product: {
    id: string;
    [key: string]: unknown;
  }) => void;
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
    listeAchats: extra?.listeAchats ?? [],
    preferences: extra?.preferences ?? [],
    allergies: extra?.allergies ?? [],
    favoris: extra?.favoris ?? [],
    purchaseHistory: extra?.purchaseHistory ?? [],
    walletBalance: extra?.walletBalance ?? 0,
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

export function UserProvider({ children, isAuthenticated, userId, role, isTablet }: {
  children: ReactNode;
  isAuthenticated: boolean;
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
          if (!isTablet) {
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
          }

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
                {
                  ...(freshUser as Partial<Client>),
                  // Backend returns allergies in two possible locations:
                  // freshUser.client.allergies (Composants[]) takes priority,
                  // falling back to top-level freshUser.allergies (string[])
                  allergies: (
                    (freshUser as any).client?.allergies ??
                    (freshUser as any).allergies ??
                    []
                  ) as any,
                  preferences: (
                    (freshUser as any).client?.preferencesAlimentaires ??
                    (freshUser as any).preferencesAlimentaires ??
                    []
                  ) as any,
                },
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
  }, [isAuthenticated, userId, role]);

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
    (fav: { id: string;[key: string]: unknown }): void => {
      if (!client) return;
      const current = client.favoris ?? [];
      const favoriteId = String(fav.id);
      const exists = current.find(
        (f) => String((f as { idProduit?: string | number }).idProduit) === favoriteId,
      );
      const updatedFavs = exists
        ? current.filter(
          (f) => String((f as { idProduit?: string | number }).idProduit) !== favoriteId,
        )
        : [...current, fav as unknown as Produit];

      // Optimistic update — instant UI feedback
      setClient({ ...client, favoris: updatedFavs, updatedAt: new Date().toISOString() });

      // Sync to backend + SecureStore in background (fire and forget)
      const syncFav = async () => {
        try {
          if (exists) {
            await usersApi.removeFavori(favoriteId);
          } else {
            await usersApi.addFavori(favoriteId);
          }
          // Persist to SecureStore after backend confirms
          if (!isTablet) {
            const session: SessionStockee = { type: "client", client: { ...client, favoris: updatedFavs } };
            await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session)).catch(() => { });
          }
        } catch {
          // Rollback on failure
          setClient({ ...client, favoris: current, updatedAt: new Date().toISOString() });
        }
      };
      syncFav();
    },
    [client, isTablet],
  );

  // ── Purchase history ──────────────────────────────────────────────────────

  const addPurchaseRecord = useCallback(
    async (record: Recu): Promise<void> => {
      if (!client) return;
      const updatedHistory = [record, ...(client.purchaseHistory ?? [])];

      await majClient({
        ...client,
        purchaseHistory: updatedHistory,
        points: (client.points ?? 0) + (record.pointsGagnes ?? 0),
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
      try {
        // Hit the real backend endpoint: POST /products/:id/rate
        await productsApi.rate(productId, rating);
      } catch (err) {
        console.error("[UserContext] rateProduct failed:", err);
      }
      // Update local state regardless so the UI reflects the new rating instantly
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
    <UserCtx.Provider value={{ client, employe, utilisateur, updateUser, updatePreferences, updateShoppingLists, toggleFavorite, addPurchaseRecord, updatePaymentMethod, updateCartePaiement, rateProduct, addPoints, topUpWallet, }}>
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