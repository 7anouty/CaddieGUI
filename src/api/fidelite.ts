import api from "./client";

export const fideliteApi = {
  getMe: () => api.get("/fidelite/me"),

  /** Alias used by LoyaltyContext */
  getMySummary: () => api.get("/fidelite/me"),

  /** GET /fidelite/history — points transaction history for the current client */
  getHistory: () => api.get("/fidelite/history"),

  /** Alias used by LoyaltyContext */
  history: () => api.get("/fidelite/history"),

  applyDiscount: (idPanier: string, pointsToUse: number) =>
    api.post("/fidelite/apply-discount", {
      idPanier,
      pointsToUse,
    }),

  // ── Stubs for LoyaltyContext calls that have no backend endpoint yet ──────
  // The backend only has /fidelite/me, /fidelite/history, /fidelite/apply-discount.
  // These return empty arrays/null so LoyaltyContext degrades gracefully.

  listRewards: (): Promise<any[]> => Promise.resolve([]),

  redeemReward: (_rewardId: string): Promise<any> =>
    Promise.reject(new Error("redeemReward not implemented on this backend")),
};