import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

// IMPORTANT: Update this to your backend's reachable address.
// - iOS simulator: http://localhost:5000
// - Android emulator: http://10.0.2.2:5000
// - Physical device: http://<your-computer-LAN-IP>:5000
export const BASE_URL = 'http://192.168.100.117:5000';

const TOKEN_KEY = 'receipt_scanner_token';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
});

// Attach the stored JWT (if any) to every outgoing request.
api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Token storage helpers, used by AuthContext.
export async function saveToken(token) {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}
export async function getToken() {
  return SecureStore.getItemAsync(TOKEN_KEY);
}
export async function clearToken() {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export default api;

export const endpoints = {
  register: '/api/auth/register',
  login: '/api/auth/login',
  me: '/api/auth/me',
  scan: '/api/receipts/scan',
  receipts: '/api/receipts',
  receipt: (id) => `/api/receipts/${id}`,
  dashboardDaily: '/api/dashboard/daily',
  dashboardMonthly: '/api/dashboard/monthly',
  dashboardSummary: '/api/dashboard/summary',
  exportExcel: '/api/export/excel',
};

export function imageUrl(imagePath) {
  if (!imagePath) return null;
  return `${BASE_URL}${imagePath}`;
}

export const CATEGORIES = [
  'Groceries',
  'Restaurant & Dining',
  'Fuel & Transportation',
  'Health & Pharmacy',
  'Retail & Shopping',
  'Utilities',
  'Entertainment',
  'Others',
];
