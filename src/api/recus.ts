import api, { API_URL } from './client';

export const recusApi = {
  getAll: () => api.get('/recus'),

  getById: (id: string) => api.get(`/recus/${id}`),

  // PDF
  getPdfUrl: (id: string) =>
    `${API_URL}/recus/${id}/pdf`,

  // ✅ Send via panier
  sendReceiptEmailByPanier: (idPanier: string) =>
    api.post(`/recus/${idPanier}/email`),

  
  // ✅ Send via recu (NEW)
  sendReceiptEmailByRecu: (idRecu: string) =>
    api.post(`/recus/${idRecu}/email`),
};
