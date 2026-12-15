import api from './axios';

// Auth
export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
  getMe: () => api.get('/auth/me'),
  updateProfile: (data) => api.put('/auth/profile', data),
  changePassword: (data) => api.put('/auth/change-password', data),
  forgotPassword: (data) => api.post('/auth/forgot-password', data),
  resetPassword: (data) => api.put('/auth/reset-password', data),
};

// Users
export const userAPI = {
  list: (params) => api.get('/users', { params }),
  get: (id) => api.get(`/users/${id}`),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  toggleStatus: (id) => api.put(`/users/${id}/toggle-status`),
};

// Vehicles
export const vehicleAPI = {
  register: (formData) => api.post('/vehicles', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  my: () => api.get('/vehicles/my'),
  list: (params) => api.get('/vehicles', { params }),
  get: (id) => api.get(`/vehicles/${id}`),
  update: (id, data) => api.put(`/vehicles/${id}`, data),
  addPhotos: (id, formData) => api.put(`/vehicles/${id}/photos`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  verify: (id, data) => api.put(`/vehicles/${id}/verify`, data),
};

// Products
export const productAPI = {
  list: () => api.get('/products'),
  get: (id) => api.get(`/products/${id}`),
  create: (data) => api.post('/products', data),
  update: (id, data) => api.put(`/products/${id}`, data),
  toggle: (id) => api.put(`/products/${id}/toggle`),
  requestQuote: (productId, data) => api.post(`/products/${productId}/quote`, data),
  myQuotes: () => api.get('/products/quotes/my'),
};

// Applications
export const applicationAPI = {
  submit: (data) => api.post('/applications', data),
  list: (params) => api.get('/applications', { params }),
  get: (id) => api.get(`/applications/${id}`),
  review: (id, data) => api.put(`/applications/${id}/review`, data),
};

// Policies
export const policyAPI = {
  list: (params) => api.get('/policies', { params }),
  get: (id) => api.get(`/policies/${id}`),
  cancel: (id, data) => api.put(`/policies/${id}/cancel`, data),
  suspend: (id, data) => api.put(`/policies/${id}/suspend`, data),
  renew: (id) => api.post(`/policies/${id}/renew`),
  claims: (id) => api.get(`/policies/${id}/claims`),
};

// Payments
export const paymentAPI = {
  record: (data) => api.post('/payments', data),
  verify: (id, data) => api.put(`/payments/${id}/verify`, data),
  list: (params) => api.get('/payments', { params }),
  get: (id) => api.get(`/payments/${id}`),
};

// Identity Verification
export const identityAPI = {
  getMe:       ()     => api.get('/identity/me'),
  submit:      (fd)   => api.post('/identity', fd, { headers: { 'Content-Type': 'multipart/form-data' } }),
  sendOTP:     ()     => api.post('/identity/send-otp'),
  verifyOTP:   (data) => api.post('/identity/verify-otp', data),
  list:        (params) => api.get('/identity', { params }),
  review:      (id, data) => api.put(`/identity/${id}/review`, data),
};

// Garages
export const garageAPI = {
  list: () => api.get('/garages'),
  create: (data) => api.post('/garages', data),
  update: (id, data) => api.put(`/garages/${id}`, data),
  delete: (id) => api.delete(`/garages/${id}`),
};

// Claims
export const claimAPI = {
  submit: (formData) => api.post('/claims', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  list: (params) => api.get('/claims', { params }),
  get: (id) => api.get(`/claims/${id}`),
  uploadDocs: (id, formData) => api.post(`/claims/${id}/documents`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  requestInfo: (id, data) => api.put(`/claims/${id}/request-info`, data),
  assign: (id, data) => api.put(`/claims/${id}/assign`, data),
  appeal: (id, data) => api.post(`/claims/${id}/appeal`, data),
};

// Assessments
export const assessmentAPI = {
  create: (formData) => api.post('/assessments', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  update: (id, formData) => api.put(`/assessments/${id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  submit: (id, data) => api.put(`/assessments/${id}/submit`, data),
  byClaim: (claimId) => api.get(`/assessments/claim/${claimId}`),
  get: (id) => api.get(`/assessments/${id}`),
};

// AI
export const aiAPI = {
  analyze: (claimId) => api.post(`/ai/analyze/${claimId}`),
  detectDamage: (claimId) => api.post(`/ai/detect-damage/${claimId}`),
  byClaim: (claimId) => api.get(`/ai/claim/${claimId}`),
  get: (id) => api.get(`/ai/${id}`),
  modelPerformance: () => api.get('/ai/model/performance'),
};

// Decisions
export const decisionAPI = {
  record: (data) => api.post('/decisions', data),
  byClaim: (claimId) => api.get(`/decisions/claim/${claimId}`),
};

// Settlements
export const settlementAPI = {
  process: (data) => api.post('/settlements', data),
  list: (params) => api.get('/settlements', { params }),
  get: (id) => api.get(`/settlements/${id}`),
};

// Notifications
export const notificationAPI = {
  list: (params) => api.get('/notifications', { params }),
  markRead: (id) => api.put(`/notifications/${id}/read`),
  markAllRead: () => api.put('/notifications/read-all'),
};

// Reports
export const reportAPI = {
  dashboard: () => api.get('/reports/dashboard'),
  claims: (params) => api.get('/reports/claims', { params }),
  payments: (params) => api.get('/reports/payments', { params }),
  settlements: (params) => api.get('/reports/settlements', { params }),
  policies: (params) => api.get('/reports/policies', { params }),
};

// Audit
export const auditAPI = {
  list: (params) => api.get('/audit', { params }),
};

// Customers
export const customerAPI = {
  list: (params) => api.get('/customers', { params }),
  get: (id) => api.get(`/customers/${id}`),
  updateMe: (data) => api.put('/customers/me', data),
  history: (id) => api.get(`/customers/${id}/history`),
};

export default api;
