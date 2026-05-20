import api from './client';

export const authApi = {
  login: (username: string, password: string, rememberMe?: boolean) =>
    api.post(`/auth/login`, { username, password, rememberMe }),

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

  savePushToken: (token: string) =>
    api.patch('/auth/push-token', { expoPushToken: token }),
};