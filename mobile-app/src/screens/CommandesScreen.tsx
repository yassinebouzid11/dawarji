import React, { useCallback, useState, useMemo, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, RefreshControl, ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api';
import { Commande, CommandeStatus } from '../types';
import { useToast } from '../contexts/ToastContext';
import { useRealtime } from '../contexts/RealtimeContext';
import { colors, radius, shadow } from '../theme';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Card } from '../ui/Card';
import { StatusBadge } from '../ui/StatusBadge';
import { EmptyState } from '../ui/EmptyState';
import { NotificationBell } from '../ui/NotificationBell';

type Filter = 'all' | CommandeStatus;

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all',         label: 'All'         },
  { key: 'pending',     label: 'Pending'     },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'completed',   label: 'Completed'   },
];

export const CommandesScreen = ({ navigation }: any) => {
  const { show } = useToast();
  const { ordersTick } = useRealtime();
  const [commandes, setCommandes] = useState<Commande[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(async () => {
    try {
      const data = await api.getCommandes(1, 50);
      setCommandes(data.data);
    } catch {
      show('Failed to load orders', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Reload when a real-time order event arrives (socket).
  useEffect(() => { if (ordersTick > 0) load(); }, [ordersTick, load]);

  const filtered = useMemo(
    () => filter === 'all' ? commandes : commandes.filter(c => c.status === filter),
    [commandes, filter],
  );

  const onRefresh = () => { setRefreshing(true); load(); };

  const updateStatus = async (id: number, status: string, msg: string) => {
    try {
      await api.updateCommandeStatus(id, status);
      show(msg, 'success');
      load();
    } catch {
      show('Failed to update order', 'error');
    }
  };

  if (loading) {
    return (
      <View style={[styles.flex, styles.center]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="My Deliveries"
        subtitle={`${filtered.length} ${filter === 'all' ? '' : filter.replace('_', ' ') + ' '}order${filtered.length !== 1 ? 's' : ''}`}
        right={<NotificationBell />}
      />

      <View style={styles.filtersWrap}>
        {FILTERS.map(f => {
          const active = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[styles.chip, active && styles.chipActive]}
              activeOpacity={0.7}
            >
              <Text
                style={[styles.chipText, active && styles.chipTextActive]}
                numberOfLines={1}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(c) => c.id.toString()}
        renderItem={({ item }) => (
          <CommandeRow
            item={item}
            onPress={() => navigation.navigate('CommandeDetail', { id: item.id })}
            onStart={() => updateStatus(item.id, 'in_progress', 'Delivery started')}
            onComplete={() => updateStatus(item.id, 'completed', 'Delivery completed')}
          />
        )}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          <EmptyState
            icon="checkbox-outline"
            title="No orders here"
            subtitle={filter === 'all' ? 'You have no assigned deliveries.' : `No ${filter.replace('_', ' ')} orders.`}
          />
        }
      />
    </View>
  );
};

const CommandeRow = ({
  item, onPress, onStart, onComplete,
}: {
  item: Commande;
  onPress: () => void;
  onStart: () => void;
  onComplete: () => void;
}) => (
  <TouchableOpacity onPress={onPress} activeOpacity={0.85}>
    <Card style={styles.card} padding={14}>
      <View style={styles.cardTop}>
        <View style={styles.idWrap}>
          <View style={styles.idIcon}>
            <Ionicons name="cube-outline" size={14} color={colors.primary} />
          </View>
          <Text style={styles.idText}>Order #{item.id}</Text>
        </View>
        <StatusBadge status={item.status} />
      </View>

      <Text style={styles.clientName}>{item.client?.name || 'Unknown client'}</Text>
      {item.client?.address ? (
        <View style={styles.row}>
          <Ionicons name="location-outline" size={13} color={colors.slate400} />
          <Text style={styles.rowText} numberOfLines={1}>{item.client.address}</Text>
        </View>
      ) : null}

      <View style={styles.metaRow}>
        <Text style={styles.price}>{Number(item.totalPrice).toFixed(3)} TND</Text>
        <Text style={styles.date}>{item.date}</Text>
      </View>

      {item.status === 'pending' && (
        <TouchableOpacity onPress={onStart} style={[styles.actionBtn, { backgroundColor: colors.primary }]} activeOpacity={0.85}>
          <Ionicons name="play-circle" size={16} color="#fff" />
          <Text style={styles.actionText}>Start delivery</Text>
        </TouchableOpacity>
      )}
      {item.status === 'in_progress' && (
        <TouchableOpacity onPress={onComplete} style={[styles.actionBtn, { backgroundColor: colors.success }]} activeOpacity={0.85}>
          <Ionicons name="checkmark-circle" size={16} color="#fff" />
          <Text style={styles.actionText}>Mark delivered</Text>
        </TouchableOpacity>
      )}
    </Card>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center' },

  filtersWrap: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 6,
  },
  chip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.slate200,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.slate600,
    letterSpacing: 0.2,
  },
  chipTextActive: { color: '#fff' },

  listContent: { paddingHorizontal: 16, paddingBottom: 24 },

  card: { marginBottom: 10 },
  cardTop: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 10,
  },
  idWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  idIcon: {
    width: 26, height: 26, borderRadius: 8,
    backgroundColor: colors.primarySoft,
    alignItems: 'center', justifyContent: 'center',
  },
  idText: { fontSize: 13, fontWeight: '700', color: colors.slate700 },

  clientName: { fontSize: 15, fontWeight: '700', color: colors.slate800, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 },
  rowText: { fontSize: 12, color: colors.slate500, flex: 1 },

  metaRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginTop: 4, marginBottom: 4,
  },
  price: { fontSize: 16, fontWeight: '700', color: colors.success },
  date : { fontSize: 11, color: colors.slate400 },

  actionBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 10, borderRadius: radius.md, marginTop: 10,
    ...shadow.brand,
  },
  actionText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
