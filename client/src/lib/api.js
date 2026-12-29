import { compressImage } from './compressImage.js';
const BASE = import.meta.env.VITE_API_URL ?? '';
const TOKEN_KEY = 'nastown.staff';
export const SESSION_EXPIRED = 'nastown:session-expired';

export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
export function setToken(token) {
  try { token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY); } catch { }
}

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

async function request(path, { auth = false, ...options } = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  let res;
  try {
    res = await fetch(`${BASE}/api${path}`, { ...options, headers });
  } catch {
    throw new ApiError('We could not reach our server. Check your internet connection and try again.', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && auth) {
    setToken(null);
    window.dispatchEvent(new Event(SESSION_EXPIRED));
  }
  if (!res.ok) throw new ApiError(data.error || 'Something went wrong. Please try again.', res.status);
  return data;
}

const body = (method, data) => ({ method, body: JSON.stringify(data) });

export const api = {
  products: (params = {}) => request(`/products?${new URLSearchParams(params)}`),
  product: (slug) => request(`/products/${encodeURIComponent(slug)}`),
  nasPricing: () => request('/nas-pricing'),
  logFinder: (data) => request('/finder', body('POST', data)),
  enquire: (data) => request('/enquiries', body('POST', data)),
  chat: (messages) => request('/chat', body('POST', { messages })),
  offer: (data) => request('/offers', body('POST', data)),

  login: (email, password) => request('/auth/login', body('POST', { email, password })),
  totp: (ticket, code) => request('/auth/totp', body('POST', { ticket, code })),
  firstPassword: (ticket, password) => request('/auth/first-password', body('POST', { ticket, password })),
  changePassword: (current, password) => request('/auth/password', { auth: true, ...body('POST', { current, password }) }),
  newRecoveryCodes: (password) => request('/auth/recovery-codes', { auth: true, ...body('POST', { password }) }),
  logoutAll: () => request('/auth/logout-all', { auth: true, method: 'POST' }),
  resetSecurity: (id) => request(`/admin/users/${id}/reset-security`, { auth: true, method: 'POST' }),
  sendPassword: (id) => request(`/admin/users/${id}/send-password`, { auth: true, method: 'POST' }),
  me: () => request('/auth/me', { auth: true }),

  salesPricing: () => request('/admin/nas/pricing', { auth: true }),
  catalogue: () => request('/admin/nas', { auth: true }),
  createItem: (collection, data) => request(`/admin/nas/${collection}`, { auth: true, ...body('POST', data) }),
  updateItem: (collection, id, data) => request(`/admin/nas/${collection}/${id}`, { auth: true, ...body('PATCH', data) }),
  deleteItem: (collection, id) => request(`/admin/nas/${collection}/${id}`, { auth: true, method: 'DELETE' }),
  updateSettings: (data) => request('/admin/nas/settings', { auth: true, ...body('PATCH', data) }),
  changeLog: ({ before, areas } = {}) => request(`/admin/change-log?${new URLSearchParams({ ...(before && { before }), ...(areas && { areas }) })}`, { auth: true }),
  users: () => request('/admin/users', { auth: true }),
  createUser: (data) => request('/admin/users', { auth: true, ...body('POST', data) }),
  deleteUser: (id) => request(`/admin/users/${id}`, { auth: true, method: 'DELETE' }),
  enquiries: () => request('/admin/enquiries', { auth: true }),
  reviews: () => request('/reviews'),
  submitReview: (data) => request('/reviews', body('POST', data)),
  adminReviews: () => request('/admin/reviews', { auth: true }),
  createReview: (data) => request('/admin/reviews', { auth: true, ...body('POST', data) }),
  updateReview: (id, data) => request(`/admin/reviews/${id}`, { auth: true, ...body('PATCH', data) }),
  deleteReview: (id) => request(`/admin/reviews/${id}`, { auth: true, method: 'DELETE' }),
  coupons: () => request('/admin/coupons', { auth: true }),
  setCouponStatus: (id, status) => request(`/admin/coupons/${id}`, { auth: true, ...body('PATCH', { status }) }),
  deleteCoupon: (id) => request(`/admin/coupons/${id}`, { auth: true, method: 'DELETE' }),
  deleteEnquiry: (id) => request(`/admin/enquiries/${id}`, { auth: true, method: 'DELETE' }),

  blog: (params = {}) => request(`/blog?${new URLSearchParams(params)}`),
  blogPost: (slug) => request(`/blog/${encodeURIComponent(slug)}`),
  adminPosts: () => request('/admin/blog', { auth: true }),
  createPost: (data) => request('/admin/blog', { auth: true, ...body('POST', data) }),
  updatePost: (id, data) => request(`/admin/blog/${id}`, { auth: true, ...body('PATCH', data) }),
  deletePost: (id) => request(`/admin/blog/${id}`, { auth: true, method: 'DELETE' }),

  async uploadBlogImage(original) {
    const file = await compressImage(original);
    const res = await fetch(`${BASE}/api/admin/blog/images`, {
      method: 'POST',
      headers: { 'Content-Type': file.type, Authorization: `Bearer ${getToken()}` },
      body: file,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(data.error || 'Upload failed.', res.status);
    return data;
  },

  blogImageSizes: () => request('/admin/blog/images', { auth: true }),

  async replaceBlogImage(id, file) {
    const res = await fetch(`${BASE}/api/admin/blog/images/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': file.type, Authorization: `Bearer ${getToken()}` },
      body: file,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(data.error || 'Could not save the smaller image.', res.status);
    return data;
  },

  async downloadPriceSheet() {
    const res = await fetch(`${BASE}/api/admin/price-sheet.csv`, { headers: { Authorization: `Bearer ${getToken()}` } });
    if (!res.ok) throw new ApiError('Could not download the price sheet.', res.status);
    const blob = await res.blob();
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(blob),
      download: res.headers.get('content-disposition')?.match(/filename="(.+)"/)?.[1] ?? 'price-sheet.csv',
    });
    a.click();
    URL.revokeObjectURL(a.href);
  },
};

export const mediaUrl = (u) => (u && u.startsWith('/api/') ? `${BASE}${u}` : u);

export const formatPostDate = (iso) =>
  iso ? new Date(`${String(iso).slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';


export const formatInr = (n) =>
  n == null ? 'Price on request' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
