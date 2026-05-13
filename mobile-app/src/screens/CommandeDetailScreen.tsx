import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, ActivityIndicator,
  TouchableOpacity, Linking, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { Commande } from '../types';
import { useToast } from '../contexts/ToastContext';
import { colors } from '../theme';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Card } from '../ui/Card';
import { StatusBadge } from '../ui/StatusBadge';
import { PrimaryButton } from '../ui/PrimaryButton';

export const CommandeDetailScreen = ({ route, navigation }: any) => {
  const { id } = route.params;
  const { show } = useToast();
  const [commande, setCommande] = useState<Commande | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const load = async () => {
    try {
      const data = await api.getCommandeById(id);
      setCommande(data);
    } catch {
      show('Failed to load order', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  const updateStatus = async (status: string, msg: string) => {
    try {
      setUpdating(true);
      await api.updateCommandeStatus(id, status);
      show(msg, 'success');
      await load();
    } catch {
      show('Failed to update order', 'error');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.flex, styles.center]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (!commande) {
    return (
      <View style={styles.flex}>
        <ScreenHeader title="Order" onBack={() => navigation.goBack()} />
        <Text style={styles.errorText}>Order not found</Text>
      </View>
    );
  }

  const total = Number(commande.totalPrice).toFixed(3);

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title={`Order #${commande.id}`}
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Status hero */}
        <Card style={styles.hero} padding={18}>
          <Text style={styles.heroLabel}>Status</Text>
          <View style={{ marginVertical: 6 }}>
            <StatusBadge status={commande.status} />
          </View>
          <Text style={styles.heroDate}>Date: {commande.date}</Text>
        </Card>

        {/* Client */}
        <Text style={styles.section}>Client</Text>
        <Card padding={14}>
          <Row icon="person-circle-outline" label={commande.client?.name || '—'} />
          {commande.client?.phone ? <Row icon="call-outline" label={commande.client.phone} /> : null}
          {commande.client?.address ? <Row icon="location-outline" label={commande.client.address} /> : null}
          {commande.client?.email ? <Row icon="mail-outline" label={commande.client.email} /> : null}

          {commande.client?.latitude != null && commande.client?.longitude != null ? (
            <TouchableOpacity
              style={styles.navigateBtn}
              activeOpacity={0.85}
              onPress={() => openNavigation(
                commande.client!.latitude!,
                commande.client!.longitude!,
                commande.client!.name,
              )}
            >
              <Ionicons name="navigate" size={16} color="#fff" />
              <Text style={styles.navigateText}>Navigate to client</Text>
            </TouchableOpacity>
          ) : null}
        </Card>

        {/* Products */}
        {commande.commandeProduits && commande.commandeProduits.length > 0 ? (
          <>
            <Text style={styles.section}>Items ({commande.commandeProduits.length})</Text>
            <Card padding={0}>
              {commande.commandeProduits.map((cp, i) => {
                const unitPrice = cp.produit?.unitPrice;
                const lineTotal = unitPrice != null
                  ? Number(unitPrice) * cp.quantity
                  : null;
                return (
                  <View
                    key={cp.id}
                    style={[styles.itemRow, i > 0 && styles.itemRowDivider]}
                  >
                    <View style={styles.itemDot} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemName}>
                        {cp.produit?.productName || `Product #${cp.produitId}`}
                      </Text>
                      {unitPrice != null ? (
                        <Text style={styles.itemUnit}>
                          {Number(unitPrice).toFixed(3)} TND/unit · ×{cp.quantity}
                        </Text>
                      ) : (
                        <Text style={styles.itemUnit}>×{cp.quantity}</Text>
                      )}
                    </View>
                    {lineTotal != null ? (
                      <Text style={styles.itemTotal}>{lineTotal.toFixed(3)} TND</Text>
                    ) : (
                      <Text style={styles.itemQty}>×{cp.quantity}</Text>
                    )}
                  </View>
                );
              })}
            </Card>
          </>
        ) : null}

        {/* Description */}
        {commande.description ? (
          <>
            <Text style={styles.section}>Notes</Text>
            <Card padding={14}>
              <Text style={styles.description}>{commande.description}</Text>
            </Card>
          </>
        ) : null}

        {/* Total */}
        <Card style={styles.totalCard} padding={16}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>{total} TND</Text>
        </Card>

        {/* Actions */}
        {commande.status === 'pending' && (
          <PrimaryButton
            label="Start delivery"
            onPress={() => updateStatus('in_progress', 'Delivery started')}
            loading={updating}
            style={{ marginTop: 8 }}
          />
        )}
        {commande.status === 'in_progress' && (
          <PrimaryButton
            label="Mark as delivered"
            onPress={() => updateStatus('completed', 'Delivery completed')}
            loading={updating}
            variant="success"
            style={{ marginTop: 8 }}
          />
        )}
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

// Opens the device's preferred map app with driving directions to (lat, lng).
// Uses Apple Maps on iOS and Google Maps on Android — both via standard URL schemes,
// which the OS routes to whatever map app the user has installed.
const openNavigation = (lat: number, lng: number, label?: string) => {
  const enc = encodeURIComponent(label || 'Client');
  const url = Platform.select({
    ios    : `maps://?daddr=${lat},${lng}&q=${enc}`,
    android: `geo:${lat},${lng}?q=${lat},${lng}(${enc})`,
  }) || `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

  Linking.openURL(url).catch(() => {
    // Fallback to a universal web URL if the device has no map app handler.
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`);
  });
};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 16, paddingBottom: 32, gap: 4 },
  errorText: { textAlign: 'center', color: colors.slate400, marginTop: 40 },

  hero: { marginBottom: 6 },
  heroLabel: { fontSize: 11, fontWeight: '700', color: colors.slate400, letterSpacing: 1 },
  heroDate: { fontSize: 12, color: colors.slate500, marginTop: 4 },

  section: {
    fontSize: 11, fontWeight: '700', color: colors.slate400,
    letterSpacing: 1, marginTop: 18, marginBottom: 8, marginLeft: 4,
    textTransform: 'uppercase',
  },

  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  rowText: { flex: 1, fontSize: 14, color: colors.slate700 },

  navigateBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, marginTop: 10, paddingVertical: 10,
    borderRadius: 12, backgroundColor: colors.primary,
  },
  navigateText: { color: '#fff', fontWeight: '700', fontSize: 13 },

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
  itemTotal: { fontSize: 14, fontWeight: '700', color: colors.slate800, marginLeft: 8 },
  itemQty: { fontSize: 14, fontWeight: '700', color: colors.slate800 },

  description: { fontSize: 14, color: colors.slate600, lineHeight: 20 },

  totalCard: {
    marginTop: 16,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: colors.slate800,
    borderColor: colors.slate800,
  },
  totalLabel: { fontSize: 13, color: '#cbd5e1', fontWeight: '600' },
  totalValue: { fontSize: 22, fontWeight: '700', color: '#fff' },
});
