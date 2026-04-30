export type UserRole = 'SUPER_ADMIN' | 'COMPANY_MANAGER' | 'REPARTITEUR' | 'TRANSPORTEUR';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  companyId?: number | null;
}

export interface AuthState {
  user: User | null;
  token: string | null;
}
