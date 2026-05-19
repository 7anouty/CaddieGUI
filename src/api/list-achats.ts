import api from './client';

export const listAchatsApi = {
  // List all shopping lists for the authenticated user
  getAll: () =>
    api.get('/list-achats'),

  getById: (id: string) =>
    api.get(`/list-achats/${id}`),

  create: (data: { nameList?:string; productIds?: string[]; createdAt?: string, updatedAt?: string }) =>
    api.post('/list-achats', data),

  update: (id: string, data: { nameList?:string; productIds?: string[]; createdAt?: string, updatedAt?: string }) =>
    api.patch(`/list-achats/${id}`, data),

  remove: (id: string) =>
    api.delete(`/list-achats/${id}`),

  // Products within a list
  listProducts: (listId: string) =>
    api.get(`/list-achats/${listId}/products`),

  addProducts: (listId: string, productIds: string[]) =>
    api.post(`/list-achats/${listId}/products`, { productIds }),

  replaceProducts: (listId: string, productIds: string[]) =>
    api.patch(`/list-achats/${listId}/products`, { productIds }),

  removeProducts: (listId: string, productIds: string[]) =>
    api.delete(`/list-achats/${listId}/products`, { data: { productIds } }),
};
