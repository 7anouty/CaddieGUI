import api from './client';

export const offresApi = {
  getAll: () =>
    api.get('/offres'),

  getById: (id: string) =>
    api.get(`/offres/${id}`),

  // Products linked to an offer
  listProducts: (offreId: string) =>
    api.get(`/offres/${offreId}/products`),
};
