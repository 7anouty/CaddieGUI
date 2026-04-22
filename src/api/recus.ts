import api, { API_URL } from './client';

export const recusApi = {
  getAll: () =>
    api.get('/recus'),

  getById: (id: string) =>
    api.get(`/recus/${id}`),

  // Download receipt as PDF (returns blob URL for viewing)
  getPdfUrl: (id: string) =>
    `${API_URL}/recus/${id}/pdf`,

  // Send receipt by email
  sendByEmail: (id: string, data: { email: string }) =>
    api.post(`/recus/${id}/email`, data),
};
