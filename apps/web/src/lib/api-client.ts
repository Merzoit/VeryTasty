import type { Request as OrderType, MenuItem, Category, Promotion, OTPResponse, AuthResponse, TokenRefreshResponse, User, LoyaltyAccount, LoyaltyTransaction } from '@/lib/types';

const publicApiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';
const API_BASE = typeof window === 'undefined'
  ? process.env.INTERNAL_API_URL || publicApiBase
  : publicApiBase;

function getAuthToken(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return localStorage.getItem('access_token');
}

function getRefreshToken(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return localStorage.getItem('refresh_token');
}

function adminHeaders(): Record<string, string> {
  if (typeof window === 'undefined') {
    return {};
  }
  const adminToken = localStorage.getItem('admin_access_token');
  return adminToken ? { 'X-Admin-Token': adminToken } : {};
}

function flattenApiError(errorData: unknown): string {
  if (!errorData || typeof errorData !== 'object') {
    return '';
  }
  const data = errorData as Record<string, unknown>;
  if (typeof data.detail === 'string') {
    return data.detail;
  }
  if (typeof data.message === 'string') {
    return data.message;
  }
  return Object.entries(data)
    .map(([key, value]) => {
      const text = Array.isArray(value) ? value.join(', ') : String(value);
      return key === 'non_field_errors' ? text : `${key}: ${text}`;
    })
    .filter(Boolean)
    .join('; ');
}

export async function apiRequest<T>(path: string, options: RequestInit = {}, unwrapResults = true): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (options.headers) {
    if (typeof options.headers === 'object' && !Array.isArray(options.headers)) {
      for (const [key, value] of Object.entries(options.headers)) {
        if (typeof value === 'string') {
          headers[key] = value;
        }
      }
    }
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: options.cache ?? 'no-store',
  });

  if (!response.ok) {
    let errorData: unknown = {};
    try {
      errorData = await response.json();
    } catch {
      errorData = {};
    }
    console.error('API Error:', response.status, errorData);
    const message = flattenApiError(errorData) || `API error: ${response.status}`;
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text) {
    return undefined as T;
  }

  const data = JSON.parse(text);

  if (unwrapResults && data && typeof data === 'object' && 'results' in data && Array.isArray(data.results)) {
    return data.results as T;
  }

  return data as T;
}

// Menu API
async function getMenuCollection<T>(path: string, params: URLSearchParams, admin?: boolean): Promise<T[]> {
  const items: T[] = [];
  const options = { headers: admin ? adminHeaders() : {} };

  for (let page = 1; ; page += 1) {
    if (page > 1) params.set('page', String(page));
    const query = params.toString();
    const response = await apiRequest<T[] | { results: T[]; next: string | null }>(
      `${path}${query ? '?' + query : ''}`, options, false,
    );
    if (Array.isArray(response)) return response;
    items.push(...response.results);
    if (!response.next) return items;
  }
}

export async function getMenuItems(categorySlug?: string, opts?: { admin?: boolean }): Promise<MenuItem[]> {
  const params = new URLSearchParams();
  if (categorySlug) params.set('category', categorySlug);
  return getMenuCollection<MenuItem>('/menu/items/', params, opts?.admin);
}

export async function getCategories(opts?: { admin?: boolean }): Promise<Category[]> {
  return getMenuCollection<Category>('/menu/categories/', new URLSearchParams(), opts?.admin);
}

export async function getMenuItemById(id: number): Promise<MenuItem> {
  return apiRequest<MenuItem>(`/menu/items/${id}/`);
}

export async function createMenuItem(data: {
  name: string;
  description?: string;
  price: string;
  quantity: string;
  unit: string;
  category?: number;
  category_ids?: number[];
  image_url?: string;
  is_active?: boolean;
  stop_list?: boolean;
}): Promise<MenuItem> {
  return apiRequest<MenuItem>('/menu/items/', {
    method: 'POST',
    body: JSON.stringify(data),
    headers: adminHeaders(),
  });
}

export async function updateMenuItem(id: number, data: {
  name?: string;
  description?: string;
  price?: string;
  quantity?: string;
  unit?: string;
  category_ids?: number[];
  image_url?: string;
  is_active?: boolean;
  stop_list?: boolean;
}): Promise<MenuItem> {
  return apiRequest<MenuItem>(`/menu/items/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify(data),
    headers: adminHeaders(),
  });
}

export async function deleteMenuItem(id: number): Promise<void> {
  await apiRequest<void>(`/menu/items/${id}/`, {
    method: 'DELETE',
    headers: adminHeaders(),
  });
}

export async function createCategory(data: {
  name: string;
  description?: string;
}): Promise<Category> {
  return apiRequest<Category>('/menu/categories/', {
    method: 'POST',
    body: JSON.stringify(data),
    headers: adminHeaders(),
  });
}

export async function deleteCategory(id: number): Promise<void> {
  await apiRequest<void>(`/menu/categories/${id}/`, {
    method: 'DELETE',
    headers: adminHeaders(),
  });
}

export async function getPromotions(opts?: { admin?: boolean }): Promise<Promotion[]> {
  return apiRequest<Promotion[]>('/promotions/', {
    headers: opts?.admin ? adminHeaders() : {},
  });
}

export async function createPromotion(data: {
  title: string;
  description?: string;
  promotion_type: string;
  discount_value: string | null;
  start_at: string | null;
  end_at: string | null;
  audience_type?: string;
  image_url?: string;
  status?: string;
}): Promise<Promotion> {
  return apiRequest<Promotion>('/promotions/', {
    method: 'POST',
    body: JSON.stringify(data),
    headers: adminHeaders(),
  });
}

export async function updatePromotion(id: number, data: {
  title?: string;
  description?: string;
  promotion_type?: string;
  discount_value?: string | null;
  start_at?: string | null;
  end_at?: string | null;
  audience_type?: string;
  image_url?: string;
  status?: string;
}): Promise<Promotion> {
  return apiRequest<Promotion>(`/promotions/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify(data),
    headers: adminHeaders(),
  });
}

export async function deletePromotion(id: number): Promise<void> {
  await apiRequest<void>(`/promotions/${id}/`, {
    method: 'DELETE',
    headers: adminHeaders(),
  });
}

export async function updateOrderStatus(orderId: number, status: string): Promise<OrderType> {
  const adminToken = localStorage.getItem('admin_access_token');
  const headers: Record<string, string> = {};
  if (adminToken) {
    headers['X-Admin-Token'] = adminToken;
  }
  
  return apiRequest<OrderType>(`/orders/${orderId}/status/`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
    headers,
  });
}

// Auth API
export async function requestOtp(phone: string, deviceInfo = ''): Promise<OTPResponse> {
  return apiRequest<OTPResponse>('/auth/request-otp/', {
    method: 'POST',
    body: JSON.stringify({ phone, device_info: deviceInfo }),
  });
}

export async function verifyOtp(phone: string, otpCode: string, deviceInfo = ''): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/verify-otp/', {
    method: 'POST',
    body: JSON.stringify({ phone, otp_code: otpCode, device_info: deviceInfo }),
  });
}

export async function refreshAccessToken(refreshToken: string): Promise<TokenRefreshResponse> {
  // Используем raw fetch, чтобы не подставлять истёкший access_token в Authorization
  const response = await fetch(`${API_BASE}/auth/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Не удалось обновить токен');
  }

  return await response.json();
}

export async function logout(refreshToken: string): Promise<{ status: string }> {
  return apiRequest<{ status: string }>('/auth/logout/', {
    method: 'POST',
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
}

// User API
export async function getUserProfile(): Promise<User> {
  return apiRequest<User>('/auth/me/');
}

export async function updateUserProfile(data: {
  name?: string;
  birth_date?: string | null;
  marketing_consent?: boolean;
}): Promise<User> {
  return apiRequest<User>('/auth/me/', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

// Orders API
export async function createRequest(data: {
  items: Array<{ menu_item: number | null; name_snapshot: string; price_snapshot: string; qty: number }>;
  comment?: string;
  channel?: string;
}): Promise<Request> {
  return apiRequest<Request>('/orders/', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// Loyalty API
export async function getLoyaltyBalance(): Promise<LoyaltyAccount> {
  return apiRequest<LoyaltyAccount>('/loyalty/me/');
}

export async function getLoyaltyHistory(): Promise<LoyaltyTransaction[]> {
  return apiRequest<LoyaltyTransaction[]>('/loyalty/history/');
}

// QR Token
export async function getQrToken(): Promise<{ token: string; phone: string }> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}/loyalty/qr-token/`, {
    method: 'GET',
    headers,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Failed to get QR token');
  }

  return await response.json();
}

export async function verifyQrToken(token: string): Promise<{
  valid: boolean;
  user_id?: number;
  phone?: string;
  name?: string;
  balance?: string;
}> {
  const response = await fetch(`${API_BASE}/loyalty/qr-verify/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ token }),
  });

  return await response.json();
}

// Orders API
export async function createOrder(data: {
  items: Array<{ menu_item: number | null; name_snapshot: string; price_snapshot: string; qty: number }>;
  comment?: string;
  channel?: string;
  promotion_id?: number | null;
  guest_name?: string;
  guest_phone?: string;
  loyalty_points?: number;
  persons?: number;
  payment_method?: string;
  checkout_key?: string;
  fulfillment?: string;
  delivery_address?: string;
  expected_delivery_fee?: string;
}): Promise<OrderType & { confirmation_url?: string | null }> {
  return apiRequest<OrderType & { confirmation_url?: string | null }>('/orders/create/', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function getPaymentOptions() {
  return apiRequest<{ online: boolean }>('/orders/payment/options/', { cache: 'no-store' });
}

export function getPaymentStatus(key: string) {
  return apiRequest<{ payment_status: string }>(`/orders/payment/${encodeURIComponent(key)}/`, {
    cache: 'no-store',
  });
}

export async function getOrders(limit = 50, status?: string, admin = false): Promise<OrderType[]> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (status) params.set('status', status);
  const query = params.toString();
  return apiRequest<OrderType[]>(`/orders/?${query}`, { headers: admin ? adminHeaders() : {} });
}

export async function getOrderById(id: number, admin = false): Promise<OrderType> {
  return apiRequest<OrderType>(`/orders/${id}/`, { headers: admin ? adminHeaders() : {} });
}

// File Upload
export async function uploadFile(file: File, folder: string = 'general'): Promise<{ url: string; filename: string; size: number }> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', folder);
  
  const adminToken = localStorage.getItem('admin_access_token');
  const headers: Record<string, string> = {};
  if (adminToken) {
    headers['X-Admin-Token'] = adminToken;
  }
  
  const response = await fetch(`${API_BASE}/auth/upload/`, {
    method: 'POST',
    headers,
    body: formData,
  });
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || `Upload error: ${response.status}`);
  }
  
  return await response.json();
}

// Export API_BASE for direct use if needed
export { API_BASE };
