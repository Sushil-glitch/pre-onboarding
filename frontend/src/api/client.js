import axios from 'axios';

const API_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? 'https://pre-onboarding.onrender.com/api/v1' : 'http://localhost:5000/api/v1');

const http = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshingPromise = null;

http.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;

    if (status === 401 && !original._retry && !original.url?.includes('/auth/login') && !original.url?.includes('/auth/refresh')) {
      original._retry = true;
      try {
        if (!refreshingPromise) {
          refreshingPromise = axios
            .post(`${API_URL}/auth/refresh`, {}, { withCredentials: true })
            .then((res) => res.data?.data?.token)
            .finally(() => {
              refreshingPromise = null;
            });
        }
        const newToken = await refreshingPromise;
        if (newToken) {
          localStorage.setItem('auth_token', newToken);
          original.headers.Authorization = `Bearer ${newToken}`;
          return http(original);
        }
      } catch {
        localStorage.removeItem('auth_token');
        window.dispatchEvent(new Event('auth:unauthorized'));
      }
    }

    const message = error.response?.data?.message || error.message || 'Request failed';
    const err = new Error(message);
    err.status = status;
    err.details = error.response?.data?.details || null;
    throw err;
  }
);

export const api = {
  get: (path, config) => http.get(path, config),
  post: (path, body, config) => http.post(path, body, config),
  patch: (path, body, config) => http.patch(path, body, config),
  put: (path, body, config) => http.put(path, body, config),
  delete: (path, config) => http.delete(path, config),
};
