import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, ActivityIndicator, Alert,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { Vente } from '../types';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from '../i18n/LanguageProvider';
import { colors, radius } from '../theme';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Card } from '../ui/Card';

export const VenteDetailScreen = ({ route, navigation }: any) => {
  const { id } = route.params;
  const { show } = useToast();
  const { t } = useTranslation();
  const [vente, setVente]       = useState<Vente | null>(null);
  const [loading, setLoading]   = useState(true);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = () => {
    Alert.alert(
      t('saleDetail.deleteTitle'),
      t('saleDetail.deleteConfirm'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              setDeleting(true);
              await api.deleteVente(id);
              show(t('saleDetail.deleted'), 'success');
              navigation.goBack();
            } catch (e: any) {
              show(e?.response?.data?.message || t('saleDetail.deleteFailed'), 'error');
              setDeleting(false);
            }
          },
        },
      ],
    );
  };

  useEffect(() => {
    (async () => {
      try {
        const data = await api.getVenteById(id);
        setVente(data);
      } catch {
        show(t('saleDetail.loadFailed'), 'error');
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) {
    return (
      <View style={[styles.flex, styles.center]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (!vente) {
    return (
      <View style={styles.flex}>
        <ScreenHeader title={t('saleDetail.notFoundHeader')} onBack={() => navigation.goBack()} />
        <Text style={styles.errorText}>{t('saleDetail.notFound')}</Text>
      </View>
    );
  }

  const total = Number(vente.totalPrice).toFixed(3);

  // Backend returns date either as an ISO string (getById) or a locale string
  // (list endpoint). Try to parse — fall back to the raw value if not parseable.
  const formatDate = (raw: string) => {
    const d = new Date(raw);
    if (isNaN(d.getTime())) return raw;
    return d.toLocaleString('en-GB', {
      day: '2-digit', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  };

  return (
    <View style={styles.flex}>
      <ScreenHeader title={t('saleDetail.header')} onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Hero — icon + readable date */}
        <Card style={styles.hero} padding={18}>
          <View style={styles.heroIcon}>
            <Ionicons name="cart" size={20} color="#fff" />
          </View>
          <Text style={styles.heroTitle}>{t('saleDetail.directSale')}</Text>
          <Text style={styles.heroDate}>{formatDate(vente.date)}</Text>
        </Card>

        {/* Client */}
        <Text style={styles.section}>{t('common.client')}</Text>
        <Card padding={14}>
          <Row icon="person-circle-outline" label={vente.clientName} />
          {vente.clientAddress ? (
            <Row icon="location-outline" label={vente.clientAddress} />
          ) : null}
        </Card>

        {/* Description */}
        {vente.description ? (
          <>
            <Text style={styles.section}>{t('saleDetail.note')}</Text>
            <Card padding={14}>
              <Text style={styles.description}>{vente.description}</Text>
            </Card>
          </>
        ) : null}

        {/* Products */}
        {vente.venteProduits && vente.venteProduits.length > 0 ? (
          <>
            <Text style={styles.section}>{t('saleDetail.items', { count: vente.venteProduits.length })}</Text>
            <Card padding={0}>
              {vente.venteProduits.map((vp, i) => {
                const unit = Number(vp.unitPriceTtc ?? vp.produit?.unitPriceTtc ?? vp.unitPrice);
                const taxes = vp.produit?.taxes || [];
                const lineTotal = unit * vp.quantity;
                return (
                  <View
                    key={vp.id}
                    style={[styles.itemRow, i > 0 && styles.itemRowDivider]}
                  >
                    <View style={styles.itemDot} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemName}>
                        {vp.produit?.productName || t('common.productNum', { id: vp.produitId })}
                      </Text>
                      <Text style={styles.itemUnit}>
                        {t('common.perUnitTtc', { price: unit.toFixed(3), qty: vp.quantity })}
                      </Text>
                      {taxes.length > 0 ? (
                        <Text style={styles.itemTaxes}>
                          {taxes.map(tax => `${tax.name} ${Number(tax.rate).toFixed(2)}%`).join(' · ')}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={styles.itemTotal}>{lineTotal.toFixed(3)} TND</Text>
                  </View>
                );
              })}
            </Card>
          </>
        ) : null}

        {/* Total */}
        <Card style={styles.totalCard} padding={16}>
          <Text style={styles.totalLabel}>{t('common.totalTtc')}</Text>
          <Text style={styles.totalValue}>{total} TND</Text>
        </Card>

        {/* Delete */}
        <TouchableOpacity
          onPress={handleDelete}
          style={[styles.deleteBtn, deleting && { opacity: 0.6 }]}
          disabled={deleting}
          activeOpacity={0.85}
        >
          {deleting ? (
            <ActivityIndicator color={colors.danger} />
          ) : (
            <>
              <Ionicons name="trash-outline" size={16} color={colors.danger} />
              <Text style={styles.deleteText}>{t('saleDetail.deleteSale')}</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const Row = ({ icon, label }: { icon: any; label: string }) => (
  <View style={styles.row}>
    <Ionicons name={icon} size={16} color={colors.slate400} />
    <Text style={styles.rowText}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 16, paddingBottom: 32 },
  errorText: { textAlign: 'center', color: colors.slate400, marginTop: 40 },

  hero: {
    alignItems: 'center',
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  heroIcon: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  heroTitle: { fontSize: 18, fontWeight: '700', color: '#fff' },
  heroDate:   { fontSize: 13, color: 'rgba(255,255,255,0.85)', marginTop: 4, fontWeight: '500' },

  section: {
    fontSize: 11, fontWeight: '700', color: colors.slate400,
    letterSpacing: 1, marginTop: 18, marginBottom: 8, marginLeft: 4,
    textTransform: 'uppercase',
  },

  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  rowText: { flex: 1, fontSize: 14, color: colors.slate700 },

  description: { fontSize: 14, color: colors.slate600, lineHeight: 20 },

  itemRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 12,
  },
  itemRowDivider: { borderTopWidth: 1, borderTopColor: colors.slate100 },
  itemDot: {
    width: 6, height: 6, borderRadius: 3,
    backgroundColor: colors.primary, marginRight: 10,
  },
  itemName: { fontSize: 14, fontWeight: '600', color: colors.slate800 },
  itemUnit: { fontSize: 11, color: colors.slate500, marginTop: 2 },
  itemTaxes: { fontSize: 11, color: colors.primary, marginTop: 3 },
  itemTotal: { fontSize: 14, fontWeight: '700', color: colors.slate800, marginLeft: 8 },

  totalCard: {
    marginTop: 16,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: colors.slate800,
    borderColor: colors.slate800,
  },
  totalLabel: { fontSize: 13, color: '#cbd5e1', fontWeight: '600' },
  totalValue: { fontSize: 22, fontWeight: '700', color: '#fff' },

  deleteBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 14, marginTop: 18,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1, borderColor: '#fecaca',
  },
  deleteText: { fontSize: 14, fontWeight: '700', color: colors.danger },
});
