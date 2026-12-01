import React, { createContext, useContext, useEffect, useState } from 'react';
import type { AuthState, User } from '../types';

interface AuthContextValue extends AuthState {
  login: (user: User, token: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const stored = localStorage.getItem('dawarji_auth');
const initialState: AuthState = stored ? JSON.parse(stored) : { user: null, token: null };

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [state, setState] = useState<AuthState>(initialState);

  useEffect(() => {
    localStorage.setItem('dawarji_auth', JSON.stringify(state));
    if (state.token) {
      localStorage.setItem('dawarji_token', state.token);
    } else {
      localStorage.removeItem('dawarji_token');
    }
  }, [state]);

  const login = (user: User, token: string) => setState({ user, token });
  const logout = () => setState({ user: null, token: null });

  return <AuthContext.Provider value={{ ...state, login, logout }}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
