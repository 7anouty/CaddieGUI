import api from './client';

export const recommandationsApi = {
  // Current authenticated client's recommendations
  getMine: () =>
    api.get('/recommandations/me'),

  getById: (id: string) =>
    api.get(`/recommandations/${id}`),

  // Mark a recommendation as consulted
  markConsulted: (id: string) =>
    api.patch(`/recommandations/${id}`, { estConsulte: true }),

  // Products linked to a recommendation
  listProducts: (recId: string) =>
    api.get(`/recommandations/${recId}/products`),
};
