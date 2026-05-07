// src/api/payments.ts
import api from "./client";

export const paymentsApi = {
  walletTopUp: (amount: number) =>
    api.post("/payments/wallet/topup", {
      amount,
    }),
};