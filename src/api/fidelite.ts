import api from "./client";

export const fideliteApi = {
  getMe: () => api.get("/fidelite/me"),

applyDiscount: (idPanier: string, pointsToUse: number) =>
    api.post("/fidelite/apply-discount", {
      idPanier,
      pointsToUse,
    }),
};
