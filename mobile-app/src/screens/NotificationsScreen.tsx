import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRealtime, AppNotification } from '../contexts/RealtimeContext';
import { colors, radius } from '../theme';
import { ScreenHeader } from '../ui/ScreenHeader';
import { EmptyState } from '../ui/EmptyState';

const iconFor = (type: string): any =>
  type === 'COMMANDE_ASSIGNED' ? 'cube'
  : type === 'COMMANDE_STATUS' ? 'sync'
  : type === 'COMMANDE_DELETED' ? 'trash'
  : type === 'VENTE_CREATED'   ? 'cart'
  : type === 'VENTE_UPDATED'   ? 'cart'
  : type === 'VENTE_DELETED'   ? 'trash'
  : type === 'DEPENSE_CREATED' ? 'receipt'
  : type === 'DEPENSE_UPDATED' ? 'receipt'
  : type === 'DEPENSE_DELETED' ? 'trash'
  : 'notifications';

const tabFor = (entity: string | null): string | null =>
  entity === 'Commande' ? 'Orders'
  : entity === 'Vente'  ? 'Sales'
  : entity === 'Depense'? 'Expenses'
  : null;

const timeAgo = (iso: string) => {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60)    return 'just now';
  if (s < 3600)  return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

export const NotificationsScreen = ({ navigation }: any) => {
  const { notifications, unreadCount, reloadNotifications, markRead, markAllRead } = useRealtime();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    reloadNotifications();
    setTimeout(() => setRefreshing(false), 600);
  }, [reloadNotifications]);

  const onPress = (n: AppNotification) => {
    if (!n.read) markRead(n.id);
    const tab = tabFor(n.entity);
    if (tab) navigation.navigate('Main', { screen: tab });
    else navigation.goBack();
  };

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="Notifications"
        subtitle={unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
        onBack={() => navigation.goBack()}
        right={
          unreadCount > 0 ? (
            <TouchableOpacity onPress={markAllRead} hitSlop={8} style={styles.markAll}>
              <Text style={styles.markAllText}>Mark all</Text>
            </TouchableOpacity>
          ) : undefined
        }
      />

      <FlatList
        data={notifications}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          <EmptyState icon="notifications-outline" title="No notifications" subtitle="You're all caught up" />
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.row, !item.read && styles.rowUnread]}
            activeOpacity={0.7}
            onPress={() => onPress(item)}
          >
            <View style={styles.iconWrap}>
              <Ionicons name={iconFor(item.type)} size={16} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
              {item.body ? <Text style={styles.body} numberOfLines={2}>{item.body}</Text> : null}
              <Text style={styles.time}>{timeAgo(item.createdAt)}</Text>
            </View>
            {!item.read && <View style={styles.dot} />}
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  list: { paddingHorizontal: 16, paddingBottom: 24, flexGrow: 1 },

  markAll: {
    paddingHorizontal: 12, height: 38, borderRadius: 12,
    backgroundColor: colors.white, borderWidth: 1, borderColor: colors.slate200,
    alignItems: 'center', justifyContent: 'center',
  },
  markAllText: { fontSize: 12, fontWeight: '700', color: colors.primary },

  row: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.slate100,
    padding: 14, marginBottom: 10,
  },
  rowUnread: { borderColor: colors.primary, backgroundColor: '#eef2ff' },

  iconWrap: {
    width: 34, height: 34, borderRadius: 11,
    backgroundColor: colors.primarySoft,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { fontSize: 14, fontWeight: '700', color: colors.slate800 },
  body : { fontSize: 12, color: colors.slate500, marginTop: 2 },
  time : { fontSize: 10, color: colors.slate400, marginTop: 6, fontWeight: '600' },

  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginTop: 4 },
});
