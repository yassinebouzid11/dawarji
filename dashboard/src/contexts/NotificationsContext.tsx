import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import {
  getNotifications, markNotificationRead, markAllNotificationsRead,
} from '../services/api';

export interface Notification {
  id: number;
  type: string;
  title: string;
  body: string | null;
  entity: string | null;
  entityId: string | null;
  read: boolean;
  createdAt: string;
}

interface NotificationsValue {
  notifications: Notification[];
  unreadCount: number;
  connected: boolean;
  reload: () => void;
  markRead: (id: number) => void;
  markAllRead: () => void;
}

// Connect the socket straight to the backend origin — NOT through the Vite
// dev proxy (its ws-proxy is unreliable with Socket.IO reconnects).
// Override with VITE_SOCKET_URL in an .env file if the backend isn't local.
const SOCKET_URL =
  (import.meta as any).env?.VITE_SOCKET_URL || 'http://localhost:5000';

const Ctx = createContext<NotificationsValue | undefined>(undefined);

export const NotificationsProvider = ({ children }: { children: React.ReactNode }) => {
  const { token, user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount]     = useState(0);
  const [connected, setConnected]         = useState(false);
  const socketRef = useRef<Socket | null>(null);

  const reload = useCallback(() => {
    getNotifications(1, 30)
      .then(res => {
        setNotifications(res.data?.notifications ?? []);
        setUnreadCount(res.data?.unreadCount ?? 0);
      })
      .catch(() => {});
  }, []);

  // Initial fetch + socket connection
  useEffect(() => {
    if (!token || !user) return;
    reload();

    const socket = io(SOCKET_URL, { auth: { token }, transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect',    () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('notification', (n: Notification) => {
      setNotifications(prev => [n, ...prev].slice(0, 50));
      setUnreadCount(c => c + 1);
    });

    return () => { socket.disconnect(); socketRef.current = null; };
  }, [token, user, reload]);

  const markRead = useCallback((id: number) => {
    setNotifications(prev => prev.map(n => (n.id === id ? { ...n, read: true } : n)));
    setUnreadCount(c => Math.max(0, c - 1));
    markNotificationRead(id).catch(() => reload());
  }, [reload]);

  const markAllRead = useCallback(() => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    setUnreadCount(0);
    markAllNotificationsRead().catch(() => reload());
  }, [reload]);

  return (
    <Ctx.Provider value={{ notifications, unreadCount, connected, reload, markRead, markAllRead }}>
      {children}
    </Ctx.Provider>
  );
};

export const useNotifications = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useNotifications must be used within NotificationsProvider');
  return ctx;
};
