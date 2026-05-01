import api from "./client";
import type { UserDTO } from "@/src/types/dto";

export const usersApi = {
  getMe: () => api.get<UserDTO>("/users/me"),

  getById: (id: string) => api.get<UserDTO>(`/users/${id}`),

  updateProfile: (data: {
    nom?: string;
    prenom?: string;
    email?: string;
    numTelephone?: string;
    allergies?: string[];
    preferencesAlimentaires?: string[];
  }) => api.patch<UserDTO>("/users/me", data),

  updateAllergies: (allergies: string[]) =>
    api.patch("/users/me", { allergies }),

  // Gerant/cashier user lookup
  listClients: () => api.get("/users/clients"),
};
