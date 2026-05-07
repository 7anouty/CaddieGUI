import api from './client';

// The backend has no dedicated /fidelite/* routes.
// Loyalty data lives on the user object (GET /users/me) and
// purchase history comes from receipts (GET /recus).

export const fideliteApi = {
  /**
   * Returns the current user's loyalty summary (points, solde).
   * Maps to GET /users/me — the client sub-object contains the fields.
   */
  getMySummary: () => api.get('/users/me'),

  /**
   * Returns the client's purchase history as a proxy for points history.
   * Maps to GET /recus.
   */
  history: () => api.get('/recus'),
};