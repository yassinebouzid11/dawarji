export type Role = 'TRANSPORTEUR' | 'REPARTITEUR' | 'COMPANY_MANAGER' | 'SUPER_ADMIN';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  companyId: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Client {
  id: number;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  companyId: number;
}

export interface Produit {
  id: number;
  productName: string;
  quantity: number;             // on-hand (physical stock)
  quantityInProgress: number;   // committed to active commandes
  quantityDelivered: number;    // cumulative shipped
  available: number;            // derived: max(quantity - quantityInProgress, 0)
  unitPrice: number;
  unitPriceTtc?: number;
  taxRate?: number;
  taxes?: { id: number; name: string; rate: number }[];
  description?: string;
  companyId: number;
}

export interface CommandeProduit {
  id: number;
  produitId: number;
  quantity: number;
  unitPrice?: number;
  unitPriceTtc?: number;
  produit?: Produit;
}

export type CommandeStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';

export interface Commande {
  id: number;
  clientId: number;
  transporteurId: number;
  totalPrice: number;
  description?: string;
  status: CommandeStatus;
  date: string;
  client?: Client;
  transporteur?: Pick<User, 'id' | 'name' | 'email'>;
  commandeProduits?: CommandeProduit[];
}

export interface Depense {
  id: number;
  description?: string;
  localisation?: string;
  amount: number;
  date: string;
  userId?: number;
}

export interface VenteProduit {
  id: number;
  produitId: number;
  quantity: number;
  unitPrice: number;
  unitPriceTtc?: number;
  produit?: {
    id: number;
    productName: string;
    taxes?: { id: number; name: string; rate: number }[];
    unitPriceTtc?: number;
  };
}

export interface Vente {
  id: number;
  clientName: string;
  clientAddress?: string;
  totalPrice: number;
  description?: string;
  date: string;
  user?: { id: number; name: string };
  venteProduits?: VenteProduit[];
}

export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface AuthResponse {
  user: User;
  token: string;
}

// Navigation types
export type RootStackParamList = {
  Login: undefined;
  Main: undefined;
};

export type TabParamList = {
  Orders: undefined;
  Stock: undefined;
  Sales: undefined;
  Expenses: undefined;
  Profile: undefined;
};
