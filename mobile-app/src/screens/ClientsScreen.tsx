import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, RefreshControl,
  ActivityIndicator, TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api';
import { Client } from '../types';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from '../i18n/LanguageProvider';
import { colors, radius } from '../theme';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';

const fmtTND = (n: number) =>
  Number(n).toLocaleString('fr-TN', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + ' TND';

const AVATAR_TONES = [
  { bg: '#eef0ff', fg: '#6c63ff' },
  { bg: '#ede9fe', fg: '#8b5cf6' },
  { bg: '#dbeafe', fg: '#1d4ed8' },
  { bg: '#d1fae5', fg: '#047857' },
  { bg: '#fef3c7', fg: '#b45309' },
  { bg: '#fee2e2', fg: '#b91c1c' },
];

const initials = (name: string) =>
  name.split(' ').slice(0, 2).map(w => w[0] || '').join('').toUpperCase();

export const ClientsScreen = ({ navigation }: any) => {
  const { show } = useToast();
  const { t } = useTranslation();
  const [items, setItems] = useState<Client[]>([]);
  const [creditMap, setCreditMap] = useState<Map<number, { outstanding: number; ordersCount: number }>>(new Map());
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (q?: string) => {
    try {
      // Fetch clients and the per-client credit summary in parallel.
      // The credit endpoint already returns only commandes the transporteur delivered.
      const [list, credit] = await Promise.all([
        api.getClients(1, 100, q),
        api.getCreditClients().catch(() => ({ clients: [] as any[] })),
      ]);
      setItems(list.data);
      const m = new Map<number, { outstanding: number; ordersCount: number }>();
      for (const c of credit.clients || []) {
        m.set(c.clientId, { outstanding: Number(c.outstanding || 0), ordersCount: Number(c.ordersCount || 0) });
      }
      setCreditMap(m);
    } catch {
      show(t('clients.loadFailed'), 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(search || undefined); }, [load]));

  // Live search — debounced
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
        title={t('clients.title')}
        subtitle={t('clients.subtitle', { count: items.length })}
        onBack={navigation?.canGoBack?.() ? () => navigation.goBack() : undefined}
      />

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color={colors.slate400} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t('clients.search')}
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
        renderItem={({ item, index }) => {
          const tone   = AVATAR_TONES[index % AVATAR_TONES.length];
          const credit = creditMap.get(item.id);
          const has    = credit && credit.outstanding > 0;
          return (
            <TouchableOpacity activeOpacity={0.85}
                              onPress={() => navigation.navigate('ClientCredit', { clientId: item.id })}>
              <Card style={styles.card} padding={14}>
                <View style={styles.row}>
                  <View style={[styles.avatar, { backgroundColor: tone.bg }]}>
                    <Text style={[styles.avatarText, { color: tone.fg }]}>{initials(item.name)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{item.name}</Text>
                    {item.phone ? (
                      <View style={styles.metaRow}>
                        <Ionicons name="call-outline" size={11} color={colors.slate400} />
                        <Text style={styles.metaText}>{item.phone}</Text>
                      </View>
                    ) : null}
                    {item.address ? (
                      <View style={styles.metaRow}>
                        <Ionicons name="location-outline" size={11} color={colors.slate400} />
                        <Text style={styles.metaText} numberOfLines={1}>{item.address}</Text>
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.trailing}>
                    {has ? (
                      <View style={styles.creditPill}>
                        <Ionicons name="cash" size={11} color="#b45309" />
                        <Text style={styles.creditPillText}>{fmtTND(credit!.outstanding)}</Text>
                      </View>
                    ) : credit ? (
                      <View style={styles.settledPill}>
                        <Ionicons name="checkmark-circle" size={11} color="#047857" />
                        <Text style={styles.settledPillText}>{t('clients.settled')}</Text>
                      </View>
                    ) : null}
                    <Ionicons name="chevron-forward" size={16} color={colors.slate400} />
                  </View>
                </View>
              </Card>
            </TouchableOpacity>
          );
        }}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          <EmptyState icon="people-outline" title={t('clients.emptyTitle')} subtitle={t('clients.emptySubtitle')} />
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
  searchInput: { flex: 1, fontSize: 14, color: colors.slate800, paddingVertical: 0 },

  list: { paddingHorizontal: 16, paddingBottom: 24 },
  card: { marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44, height: 44, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontSize: 14, fontWeight: '700' },

  name: { fontSize: 15, fontWeight: '700', color: colors.slate800 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  metaText: { fontSize: 12, color: colors.slate500, flex: 1 },

  trailing: { alignItems: 'flex-end', gap: 4 },
  creditPill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 3,
    backgroundColor: '#fef3c7', borderRadius: 999,
  },
  creditPillText: { fontSize: 10, fontWeight: '800', color: '#b45309' },
  settledPill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 3,
    backgroundColor: '#d1fae5', borderRadius: 999,
  },
  settledPillText: { fontSize: 10, fontWeight: '800', color: '#047857' },
});
