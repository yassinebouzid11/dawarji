import React, { createContext, useContext, useEffect, useRef, useState, useCallback, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { api, SOCKET_URL } from '../api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

export interface AppNotification {
  id: number;
  type: string;
  title: string;
  body: string | null;
  entity: string | null;
  entityId: string | null;
  read: boolean;
  createdAt: string;
}

interface RealtimeValue {
  /** Bumps every time an order event arrives — screens watch this to reload. */
  ordersTick: number;
  notifications: AppNotification[];
  unreadCount: number;
  reloadNotifications: () => void;
  markRead: (id: number) => void;
  markAllRead: () => void;
}

const Ctx = createContext<RealtimeValue>({
  ordersTick: 0,
  notifications: [],
  unreadCount: 0,
  reloadNotifications: () => {},
  markRead: () => {},
  markAllRead: () => {},
});

export const RealtimeProvider = ({ children }: { children: ReactNode }) => {
  const { token, isLoggedIn } = useAuth();
  const { show } = useToast();
  const [ordersTick, setOrdersTick] = useState(0);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const socketRef = useRef<Socket | null>(null);

  const reloadNotifications = useCallback(() => {
    api.getNotifications(1, 30)
      .then(({ notifications, unreadCount }) => {
        setNotifications(notifications);
        setUnreadCount(unreadCount);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isLoggedIn || !token) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    reloadNotifications();

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket'],
    });
    socketRef.current = socket;

    socket.on('order:new', (o: any) => {
      show(`New order #${o.id}${o.clientName ? ` — ${o.clientName}` : ''}`, 'info');
      setOrdersTick(t => t + 1);
    });


    socket.on('notification', (n: AppNotification) => {
      setNotifications(prev => [n, ...prev].slice(0, 50));
      setUnreadCount(c => c + 1);
    });

    return () => { socket.disconnect(); socketRef.current = null; };
  }, [isLoggedIn, token, show, reloadNotifications]);

  const markRead = useCallback((id: number) => {
    setNotifications(prev => prev.map(n => (n.id === id ? { ...n, read: true } : n)));
    setUnreadCount(c => Math.max(0, c - 1));
    api.markNotificationRead(id).catch(() => reloadNotifications());
  }, [reloadNotifications]);

  const markAllRead = useCallback(() => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    setUnreadCount(0);
    api.markAllNotificationsRead().catch(() => reloadNotifications());
  }, [reloadNotifications]);

  return (
    <Ctx.Provider value={{
      ordersTick, notifications, unreadCount,
      reloadNotifications, markRead, markAllRead,
    }}>
      {children}
    </Ctx.Provider>
  );
};

export const useRealtime = () => useContext(Ctx);
