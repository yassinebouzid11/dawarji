import axios from 'axios';
import type { UserRole } from '../types';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('dawarji_token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export type LoginPayload = {
  email: string;
  password: string
 };
export type AuthResult = {
  user:{ 
      id: number;
      name: string;
      email: string;
      role: UserRole;
      companyId?: number | null
      };
  token: string };

export const login = (payload: LoginPayload) => api.post<AuthResult>('/auth/login', payload);
export const register = (payload: { name: string; email: string; password: string; role: string }) =>
  api.post<AuthResult>('/auth/register', payload);

// Users endpoints
export const getUsers = () => api.get('/users');
export const getUserById = (id: number) => api.get(`/users/${id}`);
export const createUser = (data: { name: string; email: string; password: string; role: string; companyId?: number }) =>
  api.post('/users', data);
export const updateUser = (
  id: number,
  data: Partial<{ name: string; email: string; role: string; password: string; currentPassword: string; companyId: number | string }>,
) => api.put(`/users/${id}`, data);
export const deleteUser = (id: number) => api.delete(`/users/${id}`);

// Companies endpoints
export const getCompanies = () => api.get('/companies');
export const getCompanyById = (id: number) => api.get(`/companies/${id}`);
export const createCompany = (data: { name: string; email: string; phone?: string; address?: string }) =>
  api.post('/companies', data);
export const updateCompany = (id: number, data: Partial<{ name: string; email: string; phone: string; address: string }>) =>
  api.put(`/companies/${id}`, data);
export const deleteCompany = (id: number) => api.delete(`/companies/${id}`);

// Clients endpoints
export const getClients = (page = 1, limit = 5, name?: string) => {
  const params = new URLSearchParams();
  params.append('page', page.toString());
  params.append('limit', limit.toString());
  if (name) params.append('name', name);
  return api.get(`/clients?${params.toString()}`);
};
export const getClientById = (id: number) => api.get(`/clients/${id}`);
export const createClient = (data: any) => api.post('/clients', data);
export const updateClient = (id: number, data: any) => api.put(`/clients/${id}`, data);
export const deleteClient = (id: number) => api.delete(`/clients/${id}`);

// Commandes endpoints
export const getCommandes = (page = 1, limit = 10, startDate?: string, endDate?: string, clientName?: string, transporteurName?: string) => {
  const params = new URLSearchParams();
  params.append('page', page.toString());
  params.append('limit', limit.toString());
  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);
  if (clientName) params.append('clientName', clientName);
  if (transporteurName) params.append('transporteurName', transporteurName);
  return api.get(`/commandes?${params.toString()}`);
};
export const getCommandeById = (id: number) => api.get(`/commandes/${id}`);
export const createCommande = (data: { clientId: number; transporteurId: number; produits: { produitId: number; quantity: number }[]; description?: string; status?: string; date?: string; paymentMode?: 'cash' | 'credit' }) => api.post('/commandes', data);
export const updateCommande = (id: number, data: Partial<{ clientId: number; transporteurId: number; produits: { produitId: number; quantity: number }[]; description?: string; status?: string; date?: string; paymentMode: 'cash' | 'credit' }>) => api.put(`/commandes/${id}`, data);
export const deleteCommande = (id: number) => api.delete(`/commandes/${id}`);

// Depenses endpoints
export const getDepenses = (page = 1, limit = 10, startDate?: string, endDate?: string, name?: string) => {
  const params = new URLSearchParams();
  params.append('page', page.toString());
  params.append('limit', limit.toString());
  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);
  if (name) params.append('name', name);
  return api.get(`/depenses?${params.toString()}`);
};
export const createDepense = (data: any) => api.post('/depenses', data);
export const updateDepense = (id: number, data: any) => api.put(`/depenses/${id}`, data);
export const deleteDepense = (id: number) => api.delete(`/depenses/${id}`);

// Ventes endpoints
export const getVentes = (page = 1, limit = 10, clientName?: string, userName?: string, startDate?: string, endDate?: string) => {
  const params = new URLSearchParams();
  params.append('page', page.toString());
  params.append('limit', limit.toString());
  if (clientName)      params.append('clientName', clientName);
  if (userName) params.append('userName', userName);
  if (startDate)       params.append('startDate', startDate);
  if (endDate)         params.append('endDate', endDate);
  return api.get(`/ventes?${params.toString()}`);
};
export const getVenteById = (id: number) => api.get(`/ventes/${id}`);
export const createVente = (data: {
  /** When the form picked an existing client from the search, the backend
      skips the lookup-by-name and uses this id directly. */
  clientId?: number;
  clientName: string;
  clientAddress?: string;
  produits: { produitId: number; quantity: number }[];
  description?: string;
  date?: string;
}) => api.post('/ventes', data);
export const updateVente = (id: number, data: any) => api.put(`/ventes/${id}`, data);
export const deleteVente = (id: number) => api.delete(`/ventes/${id}`);

// Produits endpoints
export const getProduits = (page = 1, limit = 5, name?: string) => {
  const params = new URLSearchParams();
  params.append('page', page.toString());
  params.append('limit', limit.toString());
  if (name) params.append('name', name);
  return api.get(`/produits?${params.toString()}`);
};
export const createProduit = (data: any) => api.post('/produits', data);
export const updateProduit = (id: number, data: any) => api.put(`/produits/${id}`, data);
export const restockProduit = (id: number, delta: number) => api.patch(`/produits/${id}/restock`, { delta });
export const deleteProduit = (id: number) => api.delete(`/produits/${id}`);

// Subscriptions
export const getMySubscription = () => api.get('/subscription/me');
export const listSubscriptions = () => api.get('/subscription');
export const startTrial   = (companyId: number, days?: number) =>
  api.post('/subscription/start-trial', { companyId, ...(days ? { days } : {}) });
export const extendSubscription = (companyId: number, payload: { days?: number; endsAt?: string; notes?: string }) =>
  api.post('/subscription/extend', { companyId, ...payload });
export const cancelSubscription = (id: number) => api.patch(`/subscription/${id}/cancel`);

// Payments + Credit
export const recordPayment = (commandeId: number, amount: number, notes?: string) =>
  api.post('/payments', { commandeId, amount, ...(notes ? { notes } : {}) });
export const recordBulkPayment = (clientId: number, amount: number, notes?: string) =>
  api.post('/payments/bulk', { clientId, amount, ...(notes ? { notes } : {}) });
export const getPaymentsForCommande = (commandeId: number) =>
  api.get(`/payments?commandeId=${commandeId}`);
export const getCreditClients = (search?: string) => {
  const params = new URLSearchParams();
  if (search) params.append('search', search);
  return api.get(`/credit/clients${params.toString() ? `?${params}` : ''}`);
};
export const getClientCredit = (clientId: number) =>
  api.get(`/credit/clients/${clientId}`);

// Notifications
export const getNotifications = (page = 1, limit = 20) =>
  api.get(`/notifications?page=${page}&limit=${limit}`);
export const markNotificationRead = (id: number) =>
  api.patch(`/notifications/${id}/read`);
export const markAllNotificationsRead = () =>
  api.patch('/notifications/read-all');

// Dashboard endpoints
export const getDashboard = () => api.get('/dashboard');

// AI demand forecasting
export const getForecast = (refresh = false) =>
  api.get(`/forecast/products${refresh ? '?refresh=1' : ''}`);

// Reports — daily transporteur summary
export const getTransporteursDaily = (date: string) =>
  api.get(`/reports/transporteurs-daily?date=${encodeURIComponent(date)}`);

export const getTransporteurDailyDetails = (userId: number, date: string) =>
  api.get(`/reports/transporteur-daily/${userId}?date=${encodeURIComponent(date)}`);

// Audit log endpoints
export const getLogs = (
  page     = 1,
  limit    = 15,
  action?  : string,
  entity?  : string,
  startDate?: string,
  endDate?  : string,
  companyId?: string,
) => {
  const params = new URLSearchParams();
  params.append('page',  page.toString());
  params.append('limit', limit.toString());
  if (action)    params.append('action',    action);
  if (entity)    params.append('entity',    entity);
  if (startDate) params.append('startDate', startDate);
  if (endDate)   params.append('endDate',   endDate);
  if (companyId) params.append('companyId', companyId);
  return api.get(`/audit?${params.toString()}`);
};

export default api;