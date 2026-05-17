import api from "./client";

export const recommandationsApi = {
  getMine: () => api.get("/recommandations/me"),

  getById: (id: string) => api.get(`/recommandations/${id}`),

  markConsulted: (id: string) =>
    api.patch(`/recommandations/${id}`, {
      estConsulte: true,
    }),

  listProducts: (recId: string) =>
    api.get(`/recommandations/${recId}/products`),

  triggerForPanier: (idPanier: string, params?: any) =>
    api.get(`/recommandations/trigger/panier/${idPanier}`, { params }),
};