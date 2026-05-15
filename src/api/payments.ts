// src/api/payments.ts
import api from "./client";

export const paymentsApi = {
  walletTopUp: (amount: number) =>
    api.post("/payments/wallet/topup", { amount }),

  /** GET /payments — list current client's orders */
  getAll: () => api.get("/payments"),
};