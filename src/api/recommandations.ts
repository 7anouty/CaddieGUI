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

  triggerForPanier: async (
    idPanier: string,
    params?: {
      active_event?: string;
      active_season?: string;
      k?: number;
    },
  ) => {
    const { data } = await api.get(
      `/recommandations/trigger/panier/${idPanier}`,
      {
        params,
      },
    );

    return data;
  },
};
