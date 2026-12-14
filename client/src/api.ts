import type {
  CreateSalePayload,
  DailySalesReport,
  DashboardData,
  Product,
  Sale,
  SalesPeriod,
  StoreSettings,
  User,
} from './types';

const TOKEN_KEY = 'pos_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const token = getToken();
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !url.includes('/api/auth/login')) {
      setToken(null);
    }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function login(username: string, password: string) {
  return request<{ token: string; user: User }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export function logout() {
  return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
}

export function getMe() {
  return request<{ user: User }>('/api/auth/me');
}

export function getUsers() {
  return request<User[]>('/api/auth/users');
}

export function createUser(body: {
  username: string;
  display_name: string;
  role: 'manager' | 'cashier';
  password: string;
}) {
  return request<User>('/api/auth/users', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function changePassword(current_password: string, new_password: string) {
  return request<{ ok: boolean }>('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ current_password, new_password }),
  });
}

export function getProducts(q?: string, category?: string): Promise<Product[]> {
  const params = new URLSearchParams();
  if (q?.trim()) params.set('q', q.trim());
  if (category && category !== 'All') params.set('category', category);
  const query = params.toString();
  return request(`/api/products${query ? `?${query}` : ''}`);
}

export function getCategories(): Promise<string[]> {
  return request('/api/products/categories');
}

export function createProduct(body: {
  name: string;
  sku: string;
  price: number;
  stock: number;
  category?: string;
  low_stock_threshold?: number;
}): Promise<Product> {
  return request('/api/products', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updateProduct(
  id: number,
  body: {
    name: string;
    sku: string;
    price: number;
    stock: number;
    category?: string;
    low_stock_threshold?: number;
  }
): Promise<Product> {
  return request(`/api/products/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

export function adjustStock(id: number, delta: number): Promise<Product> {
  return request(`/api/products/${id}/stock`, {
    method: 'POST',
    body: JSON.stringify({ delta }),
  });
}

export function deleteProduct(id: number): Promise<{ ok: boolean; id: number; name: string }> {
  return request(`/api/products/${id}`, {
    method: 'DELETE',
  });
}

export function importProducts(
  items: Array<{
    name: string;
    sku: string;
    category: string;
    price: number;
    stock: number;
    low_stock_threshold: number;
  }>
): Promise<{
  ok: boolean;
  created: number;
  updated: number;
  skipped: number;
  errors: string[];
  error_count: number;
}> {
  return request('/api/products/import', {
    method: 'POST',
    body: JSON.stringify({ items }),
  });
}

export function createSale(payload: CreateSalePayload): Promise<Sale> {
  return request('/api/sales', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getDailySales(
  date: string,
  period: SalesPeriod = 'day'
): Promise<DailySalesReport> {
  const params = new URLSearchParams({
    date,
    period,
  });
  return request(`/api/sales/daily?${params.toString()}`);
}

export function getSale(id: number): Promise<Sale> {
  return request(`/api/sales/${id}`);
}

export function voidSale(id: number, reason: string): Promise<Sale> {
  return request(`/api/sales/${id}/void`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function getSettings(): Promise<StoreSettings> {
  return request('/api/settings');
}

export function updateSettings(body: StoreSettings): Promise<StoreSettings> {
  return request('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

export function getDashboard(
  date?: string,
  period: SalesPeriod = 'day'
): Promise<DashboardData> {
  const params = new URLSearchParams({ period });
  if (date) params.set('date', date);
  return request(`/api/dashboard?${params.toString()}`);
}

export async function downloadBackup() {
  const token = getToken();
  const res = await fetch('/api/backup', {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Backup failed (${res.status})`);
  }

  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || `pos-backup-${Date.now()}.db`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
