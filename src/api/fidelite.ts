import api from "./client";

export const fideliteApi = {
  getMe: () => api.get("/fidelite/me"),

  /** GET /fidelite/history — points transaction history for the current client */
  getHistory: () => api.get("/fidelite/history"),

  applyDiscount: (idPanier: string, pointsToUse: number) =>
    api.post("/fidelite/apply-discount", {
      idPanier,
      pointsToUse,
    }),
};