import React, { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { api } from '../api';
import { useAuth } from './AuthContext';

export interface AppSubscription {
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
  subscription: AppSubscription | null;
  /** True when the backend would block this account from any data action. */
  blocked: boolean;
  loading: boolean;
  refresh: () => void;
}

const Ctx = createContext<Value>({ subscription: null, blocked: false, loading: false, refresh: () => {} });

export const SubscriptionProvider = ({ children }: { children: ReactNode }) => {
  const { isLoggedIn, token } = useAuth();
  const [subscription, setSubscription] = useState<AppSubscription | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(() => {
    if (!isLoggedIn || !token) return;
    setLoading(true);
    api.getMySubscription()
      .then(({ subscription }) => {
        setSubscription(subscription ?? null);
        // "blocked" = no usable subscription at all (expired/cancelled/missing).
        // Grace is still readable, so it doesn't block the UI.
        const s = subscription?.status;
        setBlocked(!subscription || s === 'expired' || s === 'cancelled');
      })
      .catch(() => {
        // If even /me itself fails (e.g. network), don't block — let the user retry.
      })
      .finally(() => setLoading(false));
  }, [isLoggedIn, token]);

  useEffect(() => {
    if (!isLoggedIn) {
      setSubscription(null);
      setBlocked(false);
      return;
    }
    refresh();
    // Re-check periodically (every 5 min) so a super-admin renewal is seen
    // without forcing a relogin.
    const t = setInterval(refresh, 5 * 60 * 1000);
    return () => clearInterval(t);
  }, [isLoggedIn, refresh]);

  return (
    <Ctx.Provider value={{ subscription, blocked, loading, refresh }}>
      {children}
    </Ctx.Provider>
  );
};

export const useSubscription = () => useContext(Ctx);
