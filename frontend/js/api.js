// =============================================
//  API Helper — all backend calls go here
// =============================================

const API_BASE = 'http://localhost:5000/api';

const api = {
  // ── Auth helpers ──────────────────────────
  getToken: () => localStorage.getItem('qb_token'),
  getUser:  () => JSON.parse(localStorage.getItem('qb_user') || 'null'),

  headers(auth = true) {
    const h = { 'Content-Type': 'application/json' };
    if (auth) h['Authorization'] = `Bearer ${this.getToken()}`;
    return h;
  },

  async request(method, path, body = null, auth = true) {
    const opts = { method, headers: this.headers(auth) };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(`${API_BASE}${path}`, opts);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Request failed');
    return data;
  },

  // ── Auth ──────────────────────────────────
  login:    (body) => api.request('POST', '/auth/login',    body, false),
  register: (body) => api.request('POST', '/auth/register', body, false),

  // ── Restaurants ───────────────────────────
  getRestaurants: ()   => api.request('GET',  '/restaurants'),
  getRestaurant:  (id) => api.request('GET',  `/restaurants/${id}`),
  addMenuItem:    (id, body) => api.request('POST',  `/restaurants/${id}/menu`, body),
  updateMenuItem: (fid, body) => api.request('PATCH', `/restaurants/menu/${fid}`, body),
  deleteMenuItem: (fid) => api.request('DELETE', `/restaurants/menu/${fid}`),

  // ── Orders ────────────────────────────────
  placeOrder:   (body) => api.request('POST',  '/orders', body),
  getOrders:    ()     => api.request('GET',   '/orders'),
  getOrder:     (id)   => api.request('GET',   `/orders/${id}`),
  updateStatus: (id, status) => api.request('PATCH', `/orders/${id}/status`, { order_status: status }),

  // ── Delivery ──────────────────────────────
  myDeliveries:    ()  => api.request('GET',   '/delivery/my'),
  updateDelivery:  (id, status) => api.request('PATCH', `/delivery/${id}/status`, { delivery_status: status }),
  setAvailability: (status) => api.request('PATCH', '/delivery/availability', { availability_status: status }),
};