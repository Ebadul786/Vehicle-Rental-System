import axios from 'axios';

export const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('drivehaus_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// An expired or revoked session sends the user back to sign in instead of leaving a broken screen.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    if (error.response?.status === 401 && sessionStorage.getItem('drivehaus_token') && !url.startsWith('/auth/login')) {
      sessionStorage.removeItem('drivehaus_token');
      sessionStorage.removeItem('drivehaus_user');
      window.location.assign('/login');
    }
    return Promise.reject(error);
  },
);

export const money = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(n || 0));

export const errorMessage = (err) => err.response?.data?.message || 'Something went wrong. Please try again.';

export const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(String(value).length === 10 ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const METHOD_LABELS = { upi: 'UPI', card: 'Card', cash: 'Cash' };
export const methodLabel = (method) => METHOD_LABELS[method] || method;
