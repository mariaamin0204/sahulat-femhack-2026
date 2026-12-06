import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('sahulat_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const reqUrl = err.config?.url || '';

    // Let AuthContext handle /auth/me verification and avoid wiping storage on transient errors
    const isAuthEndpoint =
      reqUrl.includes('/auth/login') ||
      reqUrl.includes('/auth/signup') ||
      reqUrl.includes('/auth/me');

    if (status === 401 && !isAuthEndpoint && localStorage.getItem('sahulat_token')) {
      window.dispatchEvent(new CustomEvent('sahulat:unauthorized'));
    }

    return Promise.reject(err);
  }
);

export default api;