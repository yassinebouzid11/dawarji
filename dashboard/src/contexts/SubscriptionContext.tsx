import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { getMySubscription } from '../services/api';

export interface SubscriptionState {
  id: number;
  status: 'trial' | 'active' | 'grace' | 'expired' | 'cancelled';
  startedAt: string;
  endsAt: string;
  trialEnds?: string | null;
  notes?: string | null;
  daysLeft: number;
  canWrite: boolean;
  canRead: boolean;
}

interface Value {
  subscription: SubscriptionState | null;
  superAdmin: boolean;
  loading: boolean;
  refresh: () => void;
}

const Ctx = createContext<Value>({ subscription: null, superAdmin: false, loading: false, refresh: () => {} });

export const SubscriptionProvider = ({ children }: { children: React.ReactNode }) => {
  const { token, user } = useAuth();
  const [subscription, setSubscription] = useState<SubscriptionState | null>(null);
  const [superAdmin, setSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(() => {
    if (!token || !user) return;
    setLoading(true);
    getMySubscription()
      .then(res => {
        setSuperAdmin(!!res.data?.superAdmin);
        setSubscription(res.data?.subscription ?? null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token, user]);

  useEffect(() => { refresh(); }, [refresh]);

  return (
    <Ctx.Provider value={{ subscription, superAdmin, loading, refresh }}>
      {children}
    </Ctx.Provider>
  );
};

export const useSubscription = () => useContext(Ctx);
