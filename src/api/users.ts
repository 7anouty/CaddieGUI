import api from "./client";
import type { UserDTO } from "@/src/types/dto";

/**
 * Backend enum mirror (IMPORTANT)
 * Must match Prisma enum EXACTLY
 */
export enum Composants {
  EAU = "EAU",
  SUCRE = "SUCRE",
  AROME = "AROME",
  COLORANT = "COLORANT",
  SEL = "SEL",
  HUILE_VEGETALE = "HUILE_VEGETALE",
  LAIT = "LAIT",
  BEURRE = "BEURRE",
  OEUFS = "OEUFS",
  GELATINE = "GELATINE",
  FARINE = "FARINE",
  GLUTEN = "GLUTEN",
  NOIX = "NOIX",
  POISSON = "POISSON",
}

/**
 * Same idea for preferences (adjust if needed)
 */
export enum PreferenceAlimentaire {
  BIO = "BIO",
  VEGETARIEN = "VEGETARIEN",
  VEGAN = "VEGAN",
  SANS_COLORANT = "SANS_COLORANT",
  SANS_AROME = "SANS_AROME",
}

/**
 * Payload aligned with backend DTO
 */
export type UpdateProfilePayload = {
  nom?: string;
  prenom?: string;
  // email is intentionally excluded: backend DTO rejects it (400)
  numTelephone?: string;
  allergies?: Composants[];
  preferencesAlimentaires?: PreferenceAlimentaire[];
};

export const usersApi = {
  // ─────────────────────────────────────────────
  // GET CURRENT USER
  // ─────────────────────────────────────────────
  getMe: () => api.get<UserDTO>("/users/me"),

  // ─────────────────────────────────────────────
  // GET USER BY ID
  // ─────────────────────────────────────────────
  getById: (id: string) => api.get<UserDTO>(`/users/${id}`),

  // ─────────────────────────────────────────────
  // UPDATE FULL PROFILE (MAIN METHOD)
  // ─────────────────────────────────────────────
  updateProfile: (data: UpdateProfilePayload) =>
    api.patch<UserDTO>("/users/me", data),

  // ─────────────────────────────────────────────
  // OPTIONAL: update only allergies
  // (still uses correct enum)
  // ─────────────────────────────────────────────
  updateAllergies: (allergies: Composants[]) =>
    api.patch<UserDTO>("/users/me", { allergies }),

  // ─────────────────────────────────────────────
  // GERANT / ADMIN
  // ─────────────────────────────────────────────
  listClients: () => api.get("/users/clients"),

  /** GET /users/me/favoris — returns the client's favorite products */
  getFavoris: (): Promise<any[]> => api.get("/users/me/favoris"),

  /** POST /users/me/favoris/:productId — add a product to favorites */
  addFavori: (productId: string): Promise<any> =>
    api.post(`/users/me/favoris/${productId}`),

  
  /** DELETE /users/me/favoris/:productId — remove a product from favorites */
  removeFavori: (productId: string): Promise<any> =>
    api.delete(`/users/me/favoris/${productId}`),
};
