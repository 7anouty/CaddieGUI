import api, { API_URL } from './client';

export const authApi = {
  login: (username: string, password: string, rememberMe?: boolean) =>
    api.post(`${API_URL}/auth/login`, { username, password, rememberMe }),

  register: (data: {
    username: string;
    password: string;
    prenom: string;
    nom: string;
    numTelephone: string;
    email: string;
    allergies?: string[];
    preferencesAlimentaires?: string[];
  }) => api.post('/auth/register', data),

  getMe: () => api.get('/auth/me'),

  refresh: (refreshToken: string) =>
    api.post('/auth/refresh', { refreshToken }),

  logout: () => api.post('/auth/logout'),
};
