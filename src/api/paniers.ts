import api from "./client";

export const paniersApi = {
  // List current user's paniers (active and completed)
  getAll: () => api.get("/paniers"),

  getById: (id: string) => api.get(`/paniers/${id}`),

  create: (data: { idClient?: string; idCaddie?: string }) =>
    api.post("/paniers", data),

  update: (id: string, data: Record<string, unknown>) =>
    api.patch(`/paniers/${id}`, data),

  remove: (id: string) => api.delete(`/paniers/${id}`),

  // Items
  listItems: (panierId: string) => api.get(`/paniers/${panierId}/items`),

  addItem: (panierId: string, data: { idProduit: string; qte: number }) =>
    api.post(`/paniers/${panierId}/items`, data),

  updateItem: (panierId: string, idProduit: string, data: { qte: number }) =>
    api.patch(`/paniers/${panierId}/items/${idProduit}`, data),

  removeItem: (panierId: string, idProduit: string) =>
    api.delete(`/paniers/${panierId}/items/${idProduit}`),

  // Checkout
  checkout: (panierId: string, data: { methodeDePaiement: string }) =>
    api.post(`/paniers/${panierId}/checkout`, data),

  // Get receipt linked to a panier
  getRecu: (panierId: string) => api.get(`/paniers/${panierId}/recu`),

  // QR checkout handoff
  getQrToken: (panierId: string) => api.get(`/paniers/${panierId}/qr-token`),

  claim: (token: string) => api.post('/paniers/claim', { token }),
};