export class ApiError extends Error {
  constructor(message, status = 0, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export async function api(path, { method = 'GET', body, headers = {}, signal, cache } = {}) {
  const options = {
    method,
    credentials: 'same-origin',
    headers: { ...headers },
    signal,
  };
  if (cache) options.cache = cache;
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(path, options);
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('সার্ভারে সংযোগ করা যায়নি। ইন্টারনেট সংযোগ যাচাই করুন।', 0);
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) {
    throw new ApiError(data?.error || `অনুরোধ ব্যর্থ হয়েছে (${response.status})`, response.status, data);
  }
  return data;
}

export const apiGet = (path, options) => api(path, options);
export const apiPost = (path, body) => api(path, { method: 'POST', body });
export const apiPut = (path, body) => api(path, { method: 'PUT', body });
export const apiDelete = (path) => api(path, { method: 'DELETE' });

export async function getStore({ fresh = false } = {}) {
  if (!fresh) return api('/api/store', { cache: 'default' });
  return api(`/api/store?ts=${Date.now()}`, { cache: 'no-store' });
}

export async function getMe() {
  try {
    return await api('/api/auth/me');
  } catch {
    return { user: null };
  }
}

export function loginCustomer(payload) {
  return api('/api/auth/login', { method: 'POST', body: payload });
}

export function logoutCustomer() {
  return api('/api/auth/logout', { method: 'POST', body: {} });
}

export function getAccountOrders() {
  return api('/api/auth/orders');
}

export function createOrder(payload) {
  return api('/api/orders', { method: 'POST', body: payload });
}

export function trackOrder(id) {
  return api(`/api/orders/track/${encodeURIComponent(id)}`);
}

export function submitComplaint(payload) {
  return api('/api/complaints', { method: 'POST', body: payload });
}

export function recordVisit(payload) {
  return api('/api/visitors', { method: 'POST', body: payload }).catch(() => null);
}

export function validateCoupon(code, subtotal) {
  return api(
    `/api/coupons/validate?code=${encodeURIComponent(code)}&subtotal=${encodeURIComponent(subtotal)}`,
  );
}

// Admin
export const adminLogin = (pin) =>
  api('/api/admin/login', { method: 'POST', body: { pin } });
export const adminLogout = () => api('/api/admin/logout', { method: 'POST', body: {} });
export const adminSession = () => api('/api/admin/session');
export const adminData = () => api('/api/admin/data');
export const adminDashboard = (period = '7d') =>
  api(`/api/admin/dashboard?period=${encodeURIComponent(period)}`);
export const adminSaveSettings = (settings) =>
  api('/api/admin/settings', { method: 'PUT', body: settings });
export const adminResetSettings = () =>
  api('/api/admin/settings/reset', { method: 'POST', body: {} });
export const adminChangePin = (payload) =>
  api('/api/admin/security/pin', { method: 'PUT', body: payload });
export const adminTestNotify = () => api('/api/admin/notify/test', { method: 'POST', body: {} });
export const adminCreateProduct = (payload) =>
  api('/api/admin/products', { method: 'POST', body: payload });
export const adminUpdateProduct = (id, payload) =>
  api(`/api/admin/products/${encodeURIComponent(id)}`, { method: 'PUT', body: payload });
export const adminDeleteProduct = (id) =>
  api(`/api/admin/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const adminCreateCategory = (name) =>
  api('/api/admin/categories', { method: 'POST', body: { name } });
export const adminUpdateCategory = (id, name) =>
  api(`/api/admin/categories/${encodeURIComponent(id)}`, { method: 'PUT', body: { name } });
export const adminDeleteCategory = (id) =>
  api(`/api/admin/categories/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const adminCreateBanner = (payload) =>
  api('/api/admin/banners', { method: 'POST', body: payload });
export const adminUpdateBanner = (id, payload) =>
  api(`/api/admin/banners/${encodeURIComponent(id)}`, { method: 'PUT', body: payload });
export const adminDeleteBanner = (id) =>
  api(`/api/admin/banners/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const adminReorderBanners = (ids) =>
  api('/api/admin/banners/reorder', { method: 'PUT', body: { ids } });
export const adminCreateCoupon = (payload) =>
  api('/api/admin/coupons', { method: 'POST', body: payload });
export const adminUpdateCoupon = (id, payload) =>
  api(`/api/admin/coupons/${encodeURIComponent(id)}`, { method: 'PUT', body: payload });
export const adminDeleteCoupon = (id) =>
  api(`/api/admin/coupons/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const adminCreateUser = (payload) =>
  api('/api/admin/users', { method: 'POST', body: payload });
export const adminUpdateUser = (id, payload) =>
  api(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'PUT', body: payload });
export const adminDeleteUser = (id) =>
  api(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const adminUpdateOrder = (id, payload) =>
  api(`/api/admin/orders/${encodeURIComponent(id)}`, { method: 'PUT', body: payload });
export const adminDeleteOrder = (id) =>
  api(`/api/admin/orders/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const adminUpdateComplaint = (id, status) =>
  api(`/api/admin/complaints/${encodeURIComponent(id)}`, { method: 'PUT', body: { status } });
export const adminDeleteComplaint = (id) =>
  api(`/api/admin/complaints/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const adminClearVisitors = () => api('/api/admin/visitors', { method: 'DELETE' });
export const adminReadAllNotifications = () =>
  api('/api/admin/notifications/read-all', { method: 'PUT', body: {} });
export const adminReadNotification = (id) =>
  api(`/api/admin/notifications/${encodeURIComponent(id)}/read`, { method: 'PUT', body: {} });
export const adminDeleteNotification = (id) =>
  api(`/api/admin/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const adminRestoreBackup = (data) =>
  api('/api/admin/restore', { method: 'POST', body: data });
