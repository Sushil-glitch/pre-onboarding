import axios from 'axios';

const API_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? 'https://pre-onboarding.onrender.com/api/v1' : 'http://localhost:5000/api/v1');

const HEALTH_URL = API_URL.replace(/\/api\/v1\/?$/, '/api/health');

export function wakeUpBackend() {
  fetch(HEALTH_URL, { mode: 'cors' }).catch(() => {});
}

const http = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  timeout: 0,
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

    // Auto-retry once on cold-start network/502 error for login or session restore (/auth/me)
    if (
      (!status || status === 502 || status === 503) &&
      original &&
      !original._networkRetry &&
      (original.url?.includes('/auth/login') || original.url?.includes('/auth/me'))
    ) {
      original._networkRetry = true;
      await new Promise((r) => setTimeout(r, 2000));
      return http(original);
    }

    if (status === 401 && !original._retry && !original.url?.includes('/auth/login') && !original.url?.includes('/auth/refresh')) {
      original._retry = true;
      try {
        if (!refreshingPromise) {
          const storedRefresh = localStorage.getItem('refresh_token');
          refreshingPromise = axios
            .post(
              `${API_URL}/auth/refresh`,
              storedRefresh ? { refreshToken: storedRefresh } : {},
              { withCredentials: true, timeout: 25000 }
            )
            .then((res) => {
              const data = res.data?.data;
              if (data?.refreshToken) {
                localStorage.setItem('refresh_token', data.refreshToken);
              }
              return data?.token;
            })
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
        localStorage.removeItem('refresh_token');
        window.dispatchEvent(new Event('auth:unauthorized'));
      }
    }

    const message =
      error.response?.data?.message ||
      (error.code === 'ERR_NETWORK'
        ? 'Unable to reach the server. Please wait a few seconds for the server to wake up and try again.'
        : error.message) ||
      'Request failed';
    const err = new Error(message);
    err.status = status;
    err.code = error.response?.data?.code || null;
    err.statusInfo = error.response?.data?.statusInfo || null;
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
