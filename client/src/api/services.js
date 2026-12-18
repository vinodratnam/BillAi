import { api } from './client';

export const authApi = {
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data.data),
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data.data),
  me: () => api.get('/auth/me').then((r) => r.data.data),
};

export const vendorsApi = {
  list: (params) => api.get('/vendors', { params }).then((r) => r.data.data),
  create: (payload) => api.post('/vendors', payload).then((r) => r.data.data),
  update: (id, payload) => api.patch(`/vendors/${id}`, payload).then((r) => r.data.data),
};

export const poApi = {
  list: (params) => api.get('/purchase-orders', { params }).then((r) => r.data.data),
  get: (id) => api.get(`/purchase-orders/${id}`).then((r) => r.data.data),
  create: (payload) => api.post('/purchase-orders', payload).then((r) => r.data.data),
  update: (id, payload) => api.patch(`/purchase-orders/${id}`, payload).then((r) => r.data.data),
};

export const invoicesApi = {
  list: (params) => api.get('/invoices', { params }).then((r) => r.data.data),
  get: (id) => api.get(`/invoices/${id}`).then((r) => r.data.data),
  upload: (formData) =>
    api
      .post('/invoices/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data.data),
  update: (id, payload) => api.patch(`/invoices/${id}`, payload).then((r) => r.data.data),
  reverify: (id) => api.post(`/invoices/${id}/verify`).then((r) => r.data.data),
  decide: (id, payload) => api.post(`/invoices/${id}/decision`, payload).then((r) => r.data.data),
};

export const analyticsApi = {
  summary: () => api.get('/analytics/summary').then((r) => r.data.data),
};
