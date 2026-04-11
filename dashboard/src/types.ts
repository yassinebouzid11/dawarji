export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'REPARTITEUR' | 'TRANSPORTEUR';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthState {
  user: User | null;
  token: string | null;
}
