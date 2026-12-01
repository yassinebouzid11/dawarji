import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, RefreshControl, ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api';
import { Depense } from '../types';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from '../i18n/LanguageProvider';
import { colors, radius, shadow } from '../theme';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { NotificationBell } from '../ui/NotificationBell';

export const DepensesScreen = ({ navigation }: any) => {
  const { show } = useToast();
  const { t } = useTranslation();
  const [items, setItems] = useState<Depense[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.getDepenses(1, 50);
      setItems(data.data);
    } catch {
      show(t('expenses.loadFailed'), 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = () => { setRefreshing(true); load(); };

  const total = items.reduce((sum, d) => sum + Number(d.amount), 0);

  if (loading) {
    return (
      <View style={[styles.flex, styles.center]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <ScreenHeader title={t('expenses.title')} subtitle={t('expenses.subtitle', { count: items.length })} right={<NotificationBell />} />

      <View style={styles.summaryWrap}>
        <View style={styles.summaryCard}>
          <View style={styles.summaryIcon}>
            <Ionicons name="trending-down" size={18} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryLabel}>{t('expenses.totalExpenses')}</Text>
            <Text style={styles.summaryValue}>{total.toFixed(3)} TND</Text>
          </View>
        </View>
      </View>

      <FlatList
        data={items}
        keyExtractor={(d) => d.id.toString()}
        renderItem={({ item }) => (
          <Card style={styles.card} padding={14}>
            <View style={styles.cardTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.desc}>{item.description || t('expenses.noDescription')}</Text>
                {item.localisation ? (
                  <View style={styles.metaRow}>
                    <Ionicons name="location-outline" size={11} color={colors.slate400} />
                    <Text style={styles.metaText}>{item.localisation}</Text>
                  </View>
                ) : null}
                <View style={styles.metaRow}>
                  <Ionicons name="calendar-outline" size={11} color={colors.slate400} />
                  <Text style={styles.metaText}>{item.date}</Text>
                </View>
              </View>
              <Text style={styles.amount}>{Number(item.amount).toFixed(3)} TND</Text>
            </View>
          </Card>
        )}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          <EmptyState icon="receipt-outline" title={t('expenses.emptyTitle')} subtitle={t('expenses.emptySubtitle')} />
        }
      />

      <TouchableOpacity
        onPress={() => navigation.navigate('CreateDepense')}
        style={styles.fab}
        activeOpacity={0.85}
        testID="expenses.addButton"
        accessibilityLabel="expenses.addButton"
      >
        <Ionicons name="add" size={26} color="#fff" />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center' },

  summaryWrap: { paddingHorizontal: 16, marginBottom: 14 },
  summaryCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    padding: 14, borderRadius: radius.lg,
    backgroundColor: colors.danger,
    ...shadow.card,
  },
  summaryIcon: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center', justifyContent: 'center',
  },
  summaryLabel: { fontSize: 11, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },
  summaryValue: { fontSize: 22, fontWeight: '700', color: '#fff', marginTop: 2 },

  list: { paddingHorizontal: 16, paddingBottom: 100 },
  card: { marginBottom: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  desc: { fontSize: 14, fontWeight: '600', color: colors.slate800, marginBottom: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  metaText: { fontSize: 11, color: colors.slate500 },

  amount: { fontSize: 15, fontWeight: '700', color: colors.danger, marginLeft: 8 },

  fab: {
    position: 'absolute', right: 18, bottom: 22,
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
    ...shadow.brand,
  },
});
