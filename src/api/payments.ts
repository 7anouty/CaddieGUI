// src/api/payments.ts
import api from "./client";

export const paymentsApi = {
  /**
   * POST /payments/checkout
   * Creates a Chargily checkout session for the given panier.
   * Returns { orderId, checkoutUrl, checkoutId, montant }
   */
  checkout: (panierId: string, opts?: { description?: string }) =>
    api.post("/payments/checkout", { idPanier: panierId, ...opts }),

  /**
   * POST /payments/wallet/topup
   * Creates a Chargily wallet top-up checkout session.
   * Returns { checkoutUrl, checkoutId, montant }
   */
  walletTopUp: (amount: number) =>
    api.post("/payments/wallet/topup", { amount }),

  /** GET /payments — list current client's orders */
  getAll: () => api.get("/payments"),

  /** GET /payments/:id — get one order */
  getOne: (id: string) => api.get(`/payments/${id}`),
};