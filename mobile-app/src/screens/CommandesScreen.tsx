import React, { useCallback, useState, useMemo, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, RefreshControl, ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import { api } from '../api';
import { Commande, CommandeStatus } from '../types';
import { useToast } from '../contexts/ToastContext';
import { useRealtime } from '../contexts/RealtimeContext';
import { useTranslation } from '../i18n/LanguageProvider';
import { colors, radius, shadow } from '../theme';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Card } from '../ui/Card';
import { StatusBadge } from '../ui/StatusBadge';
import { EmptyState } from '../ui/EmptyState';
import { NotificationBell } from '../ui/NotificationBell';
import { haversineKm, optimizeRoute, formatKm, LatLng } from '../utils/geo';

type Filter = 'all' | CommandeStatus;
type SortMode = 'recent' | 'route';

// A commande annotated with its straight-line distance from the transporteur
// and, in route mode, its 1-based position in the optimized sequence.
type RowCommande = Commande & { _distanceKm: number | null; _seq: number | null };

// Labels come from the locale files: 'all' → orders.filterAll, the rest → common.orderStatus.*
const FILTERS: Filter[] = ['all', 'pending', 'in_progress', 'completed'];

const hasCoords = (c: Commande): boolean =>
  typeof c.client?.latitude === 'number' && typeof c.client?.longitude === 'number';

// Local-time YYYY-MM-DD for "today". The backend's dayRange interprets the
// string in server-local time, so this assumes server/device share a TZ.
const todayLocal = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const CommandesScreen = ({ navigation }: any) => {
  const { show } = useToast();
  const { ordersTick } = useRealtime();
  const { t } = useTranslation();
  // Filter chip label: 'all' has its own key; the rest reuse the order statuses.
  const filterLabel = (f: Filter) => f === 'all' ? t('orders.filterAll') : t(`common.orderStatus.${f}`);
  const [commandes, setCommandes] = useState<Commande[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [locDenied, setLocDenied] = useState(false);

  const load = useCallback(async () => {
    try {
      // Scope the list to today's local calendar day. Recomputed per load so
      // the screen rolls over correctly if the app stays open past midnight.
      const today = todayLocal();
      const data = await api.getCommandes(1, 50, today, today);
      setCommandes(data.data);
    } catch {
      show(t('orders.loadFailed'), 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Reload when a real-time order event arrives (socket).
  useEffect(() => { if (ordersTick > 0) load(); }, [ordersTick, load]);

  // Grab the transporteur's current position (reuses the expense-screen pattern).
  const fetchLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { setLocDenied(true); return; }
      setLocDenied(false);
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch {
      /* keep whatever we had; distances just won't show */
    }
  }, []);

  useEffect(() => { fetchLocation(); }, [fetchLocation]);

  const selectSort = (mode: SortMode) => {
    setSortMode(mode);
    if (mode === 'route' && !coords) fetchLocation();
  };

  // Annotate with distance, then (in route mode) order by a nearest-neighbour route.
  const { rows, routeStops, routeKm } = useMemo(() => {
    const base = filter === 'all' ? commandes : commandes.filter(c => c.status === filter);

    const annotated: RowCommande[] = base.map(c => ({
      ...c,
      _distanceKm: coords && hasCoords(c)
        ? haversineKm(coords, { lat: c.client!.latitude as number, lng: c.client!.longitude as number })
        : null,
      _seq: null,
    }));

    if (sortMode !== 'route' || !coords) {
      return { rows: annotated, routeStops: 0, routeKm: 0 };
    }

    const withCoord = annotated.filter(c => c._distanceKm != null);
    const without   = annotated.filter(c => c._distanceKm == null);
    const points    = withCoord.map(c => ({ lat: c.client!.latitude as number, lng: c.client!.longitude as number }));
    const { order, totalKm } = optimizeRoute(coords, points);

    const ordered: RowCommande[] = order.map((idx, i) => ({ ...withCoord[idx], _seq: i + 1 }));
    return { rows: [...ordered, ...without], routeStops: ordered.length, routeKm: totalKm };
  }, [commandes, filter, coords, sortMode]);

  const onRefresh = () => { setRefreshing(true); load(); fetchLocation(); };

  const updateStatus = async (id: number, status: string, msg: string) => {
    try {
      await api.updateCommandeStatus(id, status);
      show(msg, 'success');
      load();
    } catch {
      show(t('orders.updateFailed'), 'error');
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
        title={t('orders.title')}
        subtitle={t('orders.subtitle', { count: rows.length })}
        right={<NotificationBell />}
      />

      <View style={styles.filtersWrap}>
        {FILTERS.map(f => {
          const active = filter === f;
          return (
            <TouchableOpacity
              key={f}
              onPress={() => setFilter(f)}
              style={[styles.chip, active && styles.chipActive]}
              activeOpacity={0.7}
            >
              <Text
                style={[styles.chipText, active && styles.chipTextActive]}
                numberOfLines={1}
              >
                {filterLabel(f)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ── Sort: Recent vs Optimized route ── */}
      <View style={styles.sortWrap}>
        {([['recent', t('orders.sortRecent'), 'time-outline'], ['route', t('orders.sortRoute'), 'navigate-outline']] as const).map(
          ([key, label, icon]) => {
            const active = sortMode === key;
            return (
              <TouchableOpacity
                key={key}
                onPress={() => selectSort(key)}
                style={[styles.sortBtn, active && styles.sortBtnActive]}
                activeOpacity={0.8}
              >
                <Ionicons name={icon} size={14} color={active ? '#fff' : colors.slate600} />
                <Text style={[styles.sortText, active && styles.sortTextActive]} numberOfLines={1}>{label}</Text>
              </TouchableOpacity>
            );
          },
        )}
      </View>

      {/* ── Route banner / location notice ── */}
      {sortMode === 'route' && (
        locDenied || !coords ? (
          <TouchableOpacity style={styles.locNotice} activeOpacity={0.8} onPress={fetchLocation}>
            <Ionicons name="location-outline" size={15} color={colors.primary} />
            <Text style={styles.locNoticeText}>
              {locDenied ? t('orders.locOff') : t('orders.locGetting')}
            </Text>
          </TouchableOpacity>
        ) : routeStops > 0 ? (
          <View style={styles.routeBanner}>
            <Ionicons name="navigate" size={15} color={colors.primary} />
            <Text style={styles.routeBannerText}>
              {t('orders.routeSummary', { stops: routeStops, km: formatKm(routeKm) })}
            </Text>
          </View>
        ) : null
      )}

      <FlatList
        data={rows}
        keyExtractor={(c) => c.id.toString()}
        renderItem={({ item }) => (
          <CommandeRow
            item={item}
            seq={item._seq}
            distanceKm={item._distanceKm}
            onPress={() => navigation.navigate('CommandeDetail', { id: item.id })}
            onStart={() => updateStatus(item.id, 'in_progress', t('orders.deliveryStarted'))}
            onComplete={() => updateStatus(item.id, 'completed', t('orders.deliveryCompleted'))}
          />
        )}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          <EmptyState
            icon="checkbox-outline"
            title={t('orders.emptyTitle')}
            subtitle={filter === 'all' ? t('orders.emptyAll') : t('orders.emptyFiltered')}
          />
        }
      />
    </View>
  );
};

const CommandeRow = ({
  item, seq, distanceKm, onPress, onStart, onComplete,
}: {
  item: Commande;
  seq: number | null;
  distanceKm: number | null;
  onPress: () => void;
  onStart: () => void;
  onComplete: () => void;
}) => {
  const { t } = useTranslation();
  return (
  <TouchableOpacity onPress={onPress} activeOpacity={0.85} testID="commandes.listItem" accessibilityLabel="commandes.listItem">
    <Card style={styles.card} padding={14}>
      <View style={styles.cardTop}>
        <View style={styles.idWrap}>
          {seq != null ? (
            <View style={styles.seqBadge}>
              <Text style={styles.seqText}>{seq}</Text>
            </View>
          ) : (
            <View style={styles.idIcon}>
              <Ionicons name="cube-outline" size={14} color={colors.primary} />
            </View>
          )}
          <Text style={styles.idText}>{t('orders.orderNum', { id: item.id })}</Text>
        </View>
        {distanceKm != null ? (
          <View style={styles.distPill}>
            <Ionicons name="navigate-outline" size={11} color={colors.primary} />
            <Text style={styles.distText}>{formatKm(distanceKm)}</Text>
          </View>
        ) : (
          <StatusBadge status={item.status} />
        )}
      </View>

      <Text style={styles.clientName}>{item.client?.name || t('orders.unknownClient')}</Text>
      {item.client?.address ? (
        <View style={styles.row}>
          <Ionicons name="location-outline" size={13} color={colors.slate400} />
          <Text style={styles.rowText} numberOfLines={1}>{item.client.address}</Text>
        </View>
      ) : null}

      <View style={styles.metaRow}>
        <Text style={styles.price}>{Number(item.totalPrice).toFixed(3)} TND</Text>
        {distanceKm != null ? <StatusBadge status={item.status} /> : <Text style={styles.date}>{item.date}</Text>}
      </View>

      {item.status === 'pending' && (
        <TouchableOpacity onPress={onStart} style={[styles.actionBtn, { backgroundColor: colors.primary }]} activeOpacity={0.85}>
          <Ionicons name="play-circle" size={16} color="#fff" />
          <Text style={styles.actionText}>{t('orders.startDelivery')}</Text>
        </TouchableOpacity>
      )}
      {/* {item.status === 'in_progress' && (
        <TouchableOpacity onPress={onComplete} style={[styles.actionBtn, { backgroundColor: colors.success }]} activeOpacity={0.85}>
          <Ionicons name="checkmark-circle" size={16} color="#fff" />
          <Text style={styles.actionText}>Mark delivered</Text>
        </TouchableOpacity>
      )} */}
    </Card>
  </TouchableOpacity>
  );
};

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

  // Sort control (Recent / Optimized route)
  sortWrap: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 6,
  },
  sortBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.slate200,
  },
  sortBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  sortText: { fontSize: 12, fontWeight: '700', color: colors.slate600 },
  sortTextActive: { color: '#fff' },

  // Route banner + location notice
  routeBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 16, marginBottom: 12,
    paddingVertical: 10, paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  routeBannerText: { fontSize: 12.5, fontWeight: '700', color: colors.primary, flex: 1 },
  locNotice: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 16, marginBottom: 12,
    paddingVertical: 10, paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1, borderColor: colors.slate200,
  },
  locNoticeText: { fontSize: 12.5, fontWeight: '600', color: colors.slate600, flex: 1 },

  // Sequence badge (route order) + distance pill
  seqBadge: {
    width: 26, height: 26, borderRadius: 13,
    backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  seqText: { fontSize: 13, fontWeight: '800', color: '#fff' },
  distPill: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingVertical: 4, paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
  },
  distText: { fontSize: 11.5, fontWeight: '800', color: colors.primary },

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
