import api from "./client";
import type { UserDTO } from "@/src/types/dto";

/**
 * Backend enum mirror (IMPORTANT)
 * Must match Prisma enum EXACTLY
 */
export enum Composants {
  EAU = "EAU",
  SUCRE = "SUCRE",
  SEL = "SEL",
  HUILE_VEGETALE = "HUILE_VEGETALE",
  LAIT = "LAIT",
  BEURRE = "BEURRE",
  OEUFS = "OEUFS",
  AROME = "AROME",
  COLORANT = "COLORANT",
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
  email?: string;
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
};
