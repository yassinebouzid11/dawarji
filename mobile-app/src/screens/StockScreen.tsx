import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api';
import { Produit } from '../types';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from '../i18n/LanguageProvider';
import { colors, radius } from '../theme';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { NotificationBell } from '../ui/NotificationBell';

// Thresholds mirror dashboard/src/pages/ProduitsPage.tsx — keep them in sync.
const STOCK_CRITICAL = 5;
const STOCK_LOW      = 40;

// Tone key maps to stock.toneCritical / toneLow / toneOk in the locale files.
const stockTone = (qty: number) =>
  qty <= STOCK_CRITICAL ? { bg: '#fee2e2', text: '#b91c1c', toneKey: 'toneCritical' } :
  qty <= STOCK_LOW      ? { bg: '#fef3c7', text: '#b45309', toneKey: 'toneLow'      } :
                          { bg: '#d1fae5', text: '#047857', toneKey: 'toneOk'       };

export const StockScreen = () => {
  const { show } = useToast();
  const { t } = useTranslation();
  const [items, setItems] = useState<Produit[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (q?: string) => {
    try {
      const data = await api.getProduits(1, 100, q);
      setItems(data.data);
    } catch {
      show(t('stock.loadFailed'), 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(search || undefined); }, [load]));

  // Live search — debounce 350ms so we don't hit the API on every keystroke
  useEffect(() => {
    const t = setTimeout(() => load(search.trim() || undefined), 350);
    return () => clearTimeout(t);
  }, [search]);

  const onRefresh = () => { setRefreshing(true); load(search || undefined); };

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
        title={t('stock.title')}
        subtitle={t('stock.subtitle', { count: items.length })}
        right={<NotificationBell />}
      />

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color={colors.slate400} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t('stock.search')}
          placeholderTextColor={colors.slate400}
          returnKeyType="search"
          style={styles.searchInput}
          autoCorrect={false}
          autoCapitalize="none"
        />
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => {
          const available = Math.max(item.quantity - item.quantityInProgress, 0);
          const tone = stockTone(available);
          return (
            <Card style={styles.itemCard} padding={14}>
              <View style={styles.itemTop}>
                <Text style={styles.name}>{item.productName}</Text>
                <View style={[styles.qtyBadge, { backgroundColor: tone.bg }]}>
                  <Text style={[styles.qtyText, { color: tone.text }]}>{t('stock.availShort', { count: available })}</Text>
                </View>
              </View>
              {item.description ? (
                <Text style={styles.desc} numberOfLines={2}>{item.description}</Text>
              ) : null}

              <View style={styles.statsRow}>
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>{t('stock.onHand')}</Text>
                  <Text style={styles.statValue}>{item.quantity}</Text>
                </View>
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>{t('stock.inProgress')}</Text>
                  <Text style={[styles.statValue, item.quantityInProgress > 0 && { color: '#2563eb' }]}>
                    {item.quantityInProgress}
                  </Text>
                </View>
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>{t('stock.delivered')}</Text>
                  <Text style={styles.statValue}>{item.quantityDelivered}</Text>
                </View>
              </View>

              <View style={styles.priceRow}>
                <View style={styles.priceLeft}>
                  <Text style={styles.priceLabel}>{t('stock.unitPrice')}</Text>
                  <Text style={styles.price}>{Number(item.unitPriceTtc ?? item.unitPrice).toFixed(3)} TND TTC</Text>
                </View>
                <View style={[styles.toneTag, { borderColor: tone.text }]}>
                  <View style={[styles.toneDot, { backgroundColor: tone.text }]} />
                  <Text style={[styles.toneTagText, { color: tone.text }]}>{t(`stock.${tone.toneKey}`)}</Text>
                </View>
              </View>
            </Card>
          );
        }}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          <EmptyState icon="cube-outline" title={t('stock.emptyTitle')} subtitle={t('stock.emptySubtitle')} />
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center' },

  searchWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 16, marginBottom: 12,
    paddingHorizontal: 12, paddingVertical: 10,
    backgroundColor: colors.white, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.slate200,
  },
  searchInput: {
    flex: 1, fontSize: 14, color: colors.slate800, paddingVertical: 0,
  },

  list: { paddingHorizontal: 16, paddingBottom: 24 },
  itemCard: { marginBottom: 10 },
  itemTop: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 6,
  },
  name: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.slate800 },
  qtyBadge: {
    paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, marginLeft: 8,
  },
  qtyText: { fontSize: 11, fontWeight: '700' },

  desc: { fontSize: 12, color: colors.slate500, marginBottom: 10 },

  statsRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1, borderTopColor: colors.slate100,
  },
  stat: { flex: 1, alignItems: 'center' },
  statLabel: {
    fontSize: 9, color: colors.slate400, fontWeight: '700',
    letterSpacing: 0.6, textTransform: 'uppercase',
  },
  statValue: { fontSize: 14, fontWeight: '700', color: colors.slate800, marginTop: 2 },

  priceRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.slate100,
  },
  priceLeft: {},
  priceLabel: { fontSize: 10, color: colors.slate400, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
  price: { fontSize: 16, fontWeight: '700', color: colors.success, marginTop: 2 },

  toneTag: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 3,
    borderWidth: 1, borderRadius: 999,
  },
  toneDot: { width: 6, height: 6, borderRadius: 3 },
  toneTagText: { fontSize: 10, fontWeight: '700' },
});
