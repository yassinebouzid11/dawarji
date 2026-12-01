import React, { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, RefreshControl, ActivityIndicator,
  TouchableOpacity, Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api';
import { Vente } from '../types';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from '../i18n/LanguageProvider';
import { colors, radius, shadow } from '../theme';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { NotificationBell } from '../ui/NotificationBell';

export const VentesScreen = ({ navigation }: any) => {
  const { show } = useToast();
  const { t } = useTranslation();
  const [items, setItems] = useState<Vente[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.getVentes(1, 50);
      setItems(data.data);
    } catch {
      show(t('sales.loadFailed'), 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = () => { setRefreshing(true); load(); };

  const total = items.reduce((sum, v) => sum + Number(v.totalPrice), 0);

  if (loading) {
    return (
      <View style={[styles.flex, styles.center]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <ScreenHeader title={t('sales.title')} subtitle={t('sales.subtitle', { count: items.length })} right={<NotificationBell />} />

      <View style={styles.summaryWrap}>
        <View style={styles.summaryCard}>
          <View style={styles.summaryIcon}>
            <Ionicons name="trending-up" size={18} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryLabel}>{t('sales.totalRevenue')}</Text>
            <Text style={styles.summaryValue}>{total.toFixed(3)} TND</Text>
          </View>
        </View>
      </View>

      <FlatList
        data={items}
        keyExtractor={(v) => v.id.toString()}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => navigation.navigate('VenteDetail', { id: item.id })}
            android_ripple={{ color: 'rgba(108,99,255,0.08)' }}
            style={({ pressed }) => [pressed && { opacity: 0.85 }]}
          >
          <Card style={styles.card} padding={14}>
            <View style={styles.cardTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.client}>{item.clientName}</Text>
                {item.clientAddress ? (
                  <View style={styles.metaRow}>
                    <Ionicons name="location-outline" size={11} color={colors.slate400} />
                    <Text style={styles.metaText} numberOfLines={1}>{item.clientAddress}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.amount}>{Number(item.totalPrice).toFixed(3)} TND</Text>
            </View>

            {item.venteProduits && item.venteProduits.length > 0 ? (
              <View style={styles.productsWrap}>
                {item.venteProduits.map(vp => (
                  <View key={vp.id} style={styles.productPill}>
                    <Text style={styles.productText}>
                      {vp.produit?.productName || `#${vp.produitId}`} ×{vp.quantity}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={styles.footerRow}>
              <Ionicons name="calendar-outline" size={11} color={colors.slate400} />
              <Text style={styles.metaText}>{item.date}</Text>
            </View>
          </Card>
          </Pressable>
        )}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          <EmptyState icon="cart-outline" title={t('sales.emptyTitle')} subtitle={t('sales.emptySubtitle')} />
        }
      />

      <TouchableOpacity
        onPress={() => navigation.navigate('CreateVente')}
        style={styles.fab}
        activeOpacity={0.85}
        testID="ventes.addButton"
        accessibilityLabel="ventes.addButton"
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
    backgroundColor: colors.success,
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
  cardTop: { flexDirection: 'row', alignItems: 'flex-start' },
  client: { fontSize: 15, fontWeight: '700', color: colors.slate800 },
  amount: { fontSize: 16, fontWeight: '700', color: colors.success, marginLeft: 10 },

  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  metaText: { fontSize: 11, color: colors.slate500, flex: 1 },

  productsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 10 },
  productPill: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999,
    backgroundColor: colors.primarySoft,
  },
  productText: { fontSize: 11, fontWeight: '600', color: colors.primary },

  footerRow: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    marginTop: 10, paddingTop: 10,
    borderTopWidth: 1, borderTopColor: colors.slate100,
  },

  fab: {
    position: 'absolute', right: 18, bottom: 22,
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
    ...shadow.brand,
  },
});
