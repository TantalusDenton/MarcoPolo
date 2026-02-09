const API_BASE = '/api';

function getToken(): string | null {
  return localStorage.getItem('mpc_token');
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || `HTTP ${res.status}`);
  }

  return res.json();
}

async function uploadFiles(path: string, files: File[]): Promise<any> {
  const token = getToken();
  const formData = new FormData();
  files.forEach((file) => formData.append('media', file));

  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Upload failed' }));
    throw new Error(error.error || `HTTP ${res.status}`);
  }

  return res.json();
}

export const api = {
  // Auth
  register: (data: { username: string; email: string; password: string; role: string }) =>
    request<any>('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  login: (data: { email: string; password: string }) =>
    request<any>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  getMe: () => request<any>('/auth/me'),

  // Users
  getUser: (id: number) => request<any>(`/users/${id}`),
  updateProfile: (data: { bio?: string; avatarUrl?: string }) =>
    request<any>('/users/profile', { method: 'PUT', body: JSON.stringify(data) }),
  getUserProducts: (id: number) => request<any[]>(`/users/${id}/products`),

  // Products
  getProducts: (params?: Record<string, string>) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return request<any>(`/products${qs}`);
  },
  getProduct: (id: number) => request<any>(`/products/${id}`),
  createProduct: (data: any) =>
    request<any>('/products', { method: 'POST', body: JSON.stringify(data) }),
  updateProduct: (id: number, data: any) =>
    request<any>(`/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteProduct: (id: number) =>
    request<any>(`/products/${id}`, { method: 'DELETE' }),
  uploadMedia: (productId: number, files: File[]) =>
    uploadFiles(`/products/${productId}/media`, files),

  // Comments
  getComments: (productId: number) => request<any[]>(`/comments/product/${productId}`),
  addComment: (productId: number, text: string) =>
    request<any>(`/comments/product/${productId}`, { method: 'POST', body: JSON.stringify({ text }) }),
  deleteComment: (id: number) =>
    request<any>(`/comments/${id}`, { method: 'DELETE' }),

  // Ratings
  getRatingStats: (productId: number) => request<any>(`/ratings/product/${productId}`),
  rateProduct: (productId: number, score: number) =>
    request<any>(`/ratings/product/${productId}`, { method: 'POST', body: JSON.stringify({ score }) }),
  getUserRating: (productId: number) => request<any>(`/ratings/product/${productId}/user`),

  // Wallet
  getBalance: () => request<any>('/wallet/balance'),
  buyCoin: (usdAmount: number) =>
    request<any>('/wallet/buy', { method: 'POST', body: JSON.stringify({ usdAmount }) }),
  sellCoin: (coinAmount: number) =>
    request<any>('/wallet/sell', { method: 'POST', body: JSON.stringify({ coinAmount }) }),
  stake: (amount: number) =>
    request<any>('/wallet/stake', { method: 'POST', body: JSON.stringify({ amount }) }),
  unstake: (amount: number) =>
    request<any>('/wallet/unstake', { method: 'POST', body: JSON.stringify({ amount }) }),
  getTransactions: () => request<any[]>('/wallet/transactions'),
  getCoinInfo: () => request<any>('/wallet/coin-info'),
  getStakers: () => request<any>('/wallet/stakers'),

  // Search
  search: (params: Record<string, string>) => {
    const qs = new URLSearchParams(params).toString();
    return request<any>(`/search?${qs}`);
  },
  getCategories: () => request<any[]>('/search/categories'),

  // Orders
  placeOrder: (productId: number, quantity: number) =>
    request<any>('/orders', { method: 'POST', body: JSON.stringify({ productId, quantity }) }),
  getMyOrders: () => request<any[]>('/orders/my-orders'),
  getMySales: () => request<any[]>('/orders/my-sales'),
  updateOrderStatus: (id: number, status: string) =>
    request<any>(`/orders/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),
};
