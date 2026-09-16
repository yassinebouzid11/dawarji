import axios, { AxiosInstance } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AuthResponse, Commande, Client, Produit, Depense, Vente, Paginated,
} from './types';


// const API_HOST = 'http://192.168.1.19:5000';
const API_HOST = 'http://192.168.43.38:5000';
// const API_HOST = 'http://192.168.1.19:5000';
const API_BASE_URL = `${API_HOST}/api`;
export const SOCKET_URL = API_HOST;



class ApiService {
  private api: AxiosInstance;
  private token: string | null = null;

  constructor() {
    this.api = axios.create({ baseURL: API_BASE_URL, timeout: 15000 });

    this.api.interceptors.request.use(async (config) => {
      const token = await this.getToken();
      if (token) config.headers.Authorization = `Bearer ${token}`;
      return config;
    });

    this.api.interceptors.response.use(
      (r) => r,
      async (error) => {
        if (error.response?.status === 401) {
          await this.clearToken();
          await AsyncStorage.removeItem('user');
        }
        return Promise.reject(error);
      },
    );
  }

  async getToken(): Promise<string | null> {
    if (!this.token) this.token = await AsyncStorage.getItem('token');
    return this.token;
  }

  async setToken(token: string) {
    this.token = token;
    await AsyncStorage.setItem('token', token);
  }

  async clearToken() {
    this.token = null;
    await AsyncStorage.removeItem('token');
  }

  // AUTH
  login(email: string, password: string): Promise<AuthResponse> {
    return this.api.post('/auth/login', { email, password }).then(r => r.data);
  }

  // COMMANDES — backend filters to the logged-in transporteur server-side.
  // startDate/endDate are 'YYYY-MM-DD' strings (server interprets as local day).
  async getCommandes(
    page = 1, limit = 20,
    startDate?: string, endDate?: string,
  ): Promise<Paginated<Commande>> {
    const r = await this.api.get('/commandes', {
      params: {
        page, limit,
        ...(startDate ? { startDate } : {}),
        ...(endDate   ? { endDate   } : {}),
      },
    });
    return { data: r.data.commandes, ...r.data.pagination };
  }

  getCommandeById(id: number): Promise<Commande> {
    return this.api.get(`/commandes/${id}`).then(r => r.data);
  }

  updateCommandeStatus(id: number, status: string, paymentMode?: 'cash' | 'credit'): Promise<Commande> {
    return this.api
      .put(`/commandes/${id}`, { status, ...(paymentMode ? { paymentMode } : {}) })
      .then(r => r.data);
  }

  // CLIENTS — searchable list (backend filters by `name` query param).
  async getClients(page = 1, limit = 20, search?: string): Promise<Paginated<Client>> {
    const r = await this.api.get('/clients', { params: { page, limit, name: search } });
    return { data: r.data.clients, ...r.data.pagination };
  }


  // PRODUITS (STOCK) — backend filters by `name` query param.
  async getProduits(page = 1, limit = 50, search?: string): Promise<Paginated<Produit>> {
    const r = await this.api.get('/produits', { params: { page, limit, name: search } });
    return { data: r.data.produits, ...r.data.pagination };
  }

  // DEPENSES
  async getDepenses(page = 1, limit = 20): Promise<Paginated<Depense>> {
    const r = await this.api.get('/depenses', { params: { page, limit } });
    return { data: r.data.depenses, ...r.data.pagination };
  }

  createDepense(data: {
    amount: number;
    description?: string;
    localisation?: string;
    latitude?: number | null;
    longitude?: number | null;
  }): Promise<Depense> {
    return this.api.post('/depenses', data).then(r => r.data);
  }

  deleteDepense(id: number): Promise<void> {
    return this.api.delete(`/depenses/${id}`).then(() => undefined);
  }

  // VENTES (direct sales)
  async getVentes(page = 1, limit = 20): Promise<Paginated<Vente>> {
    const r = await this.api.get('/ventes', { params: { page, limit } });
    return { data: r.data.ventes, ...r.data.pagination };
  }

  getVenteById(id: number): Promise<Vente> {
    return this.api.get(`/ventes/${id}`).then(r => r.data);
  }

  deleteVente(id: number): Promise<void> {
    return this.api.delete(`/ventes/${id}`).then(() => undefined);
  }

  // COMPANY
  getCompanyById(id: number): Promise<{ id: number; name: string; email?: string }> {
    return this.api.get(`/companies/${id}`).then(r => r.data.company);
  }

  createVente(data: {
    /** If picked from the search the backend skips the lookup-by-name. */
    clientId?: number;
    clientName: string;
    clientAddress?: string;
    description?: string;
    produits: { produitId: number; quantity: number }[];
  }): Promise<Vente> {
    return this.api.post('/ventes', data).then(r => r.data);
  }

  // SUBSCRIPTION
  async getMySubscription(): Promise<{ subscription: any | null; superAdmin?: boolean }> {
    const r = await this.api.get('/subscription/me');
    return r.data;
  }

  // CREDIT (per client) + PAYMENTS
  // Backend filters to commandes this transporteur delivered.
  async getCreditClients(search?: string): Promise<{
    clients: any[];
    totals : { clients: number; ordersCount: number; totalTaken: number; totalPaid: number; outstanding: number };
  }> {
    const r = await this.api.get('/credit/clients', { params: search ? { search } : {} });
    return r.data;
  }

  async getClientCredit(clientId: number): Promise<{
    client: any;
    commandes: any[];
    totals: { ordersCount: number; totalTaken: number; totalPaid: number; outstanding: number };
  }> {
    const r = await this.api.get(`/credit/clients/${clientId}`);
    return r.data;
  }

  async recordPayment(commandeId: number, amount: number, notes?: string): Promise<{
    payment: any;
    commande: { id: number; amountPaid: number; paidAt: string | null; total: number };
  }> {
    const r = await this.api.post('/payments', { commandeId, amount, ...(notes ? { notes } : {}) });
    return r.data;
  }

  /**
   * Spread a single payment across the client's outstanding credit commandes,
   * allocated oldest-first. Server marks each one settled as it goes.
   */
  async recordBulkPayment(clientId: number, amount: number, notes?: string): Promise<{
    clientId: number;
    amount  : number;
    allocations: Array<{ commandeId: number; paymentId: number; applied: number; settled: boolean }>;
    settledCount: number;
  }> {
    const r = await this.api.post('/payments/bulk', { clientId, amount, ...(notes ? { notes } : {}) });
    return r.data;
  }

  // NOTIFICATIONS
  async getNotifications(page = 1, limit = 30): Promise<{
    notifications: any[]; unreadCount: number;
  }> {
    const r = await this.api.get('/notifications', { params: { page, limit } });
    return { notifications: r.data.notifications, unreadCount: r.data.unreadCount };
  }

  markNotificationRead(id: number): Promise<{ unreadCount: number }> {
    return this.api.patch(`/notifications/${id}/read`).then(r => r.data);
  }

  markAllNotificationsRead(): Promise<{ unreadCount: number }> {
    return this.api.patch('/notifications/read-all').then(r => r.data);
  }
}

export const api = new ApiService();
