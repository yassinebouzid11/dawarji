import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, RefreshControl,
  ActivityIndicator, TouchableOpacity, Modal, TextInput, Keyboard,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../api';
import { useToast } from '../contexts/ToastContext';
import { colors, radius, shadow } from '../theme';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';

const fmtTND = (n: number) =>
  Number(n).toLocaleString('fr-TN', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + ' TND';

const fmtDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('fr-TN') : '—';

const STATUS_TONE: Record<string, { bg: string; fg: string }> = {
  pending     : { bg: '#fef3c7', fg: '#b45309' },
  in_progress : { bg: '#dbeafe', fg: '#1d4ed8' },
  completed   : { bg: '#d1fae5', fg: '#047857' },
  cancelled   : { bg: '#fee2e2', fg: '#b91c1c' },
};

export const ClientCreditScreen = ({ route, navigation }: any) => {
  const { clientId } = route.params as { clientId: number };
  const { show } = useToast();
  const insets = useSafeAreaInsets();

  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<any>(null);

  // Manual keyboard avoidance — more predictable than KeyboardAvoidingView on
  // Android with `statusBarTranslucent` (which leaves residual padding on hide).
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', e => setKeyboardHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await api.getClientCredit(clientId);
      setData(r);
    } catch (e: any) {
      show(e?.response?.data?.message || 'Failed to load credit', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [clientId, show]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Record-payment modal (single commande)
  const [payTarget, setPayTarget] = useState<any>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payNotes,  setPayNotes]  = useState('');
  const [paying,    setPaying]    = useState(false);

  // Bulk payment modal — spreads one amount across multiple credit orders (FIFO).
  const [bulkOpen,   setBulkOpen]   = useState(false);
  const [bulkAmount, setBulkAmount] = useState('');
  const [bulkNotes,  setBulkNotes]  = useState('');
  const [bulkSubmitting, setBulkSubmitting] = useState(false);

  const openPay = (c: any) => {
    setPayTarget(c);
    const remaining = (c.totalPrice ?? 0) - (c.amountPaid ?? 0);
    setPayAmount(remaining.toFixed(3));
    setPayNotes('');
  };

  const openBulk = () => {
    setBulkAmount(String((totals.outstanding || 0).toFixed(3)));
    setBulkNotes('');
    setBulkOpen(true);
  };

  const submitBulk = async () => {
    const amt = parseFloat(bulkAmount);
    if (!(amt > 0)) { show('Enter a positive amount', 'error'); return; }
    setBulkSubmitting(true);
    try {
      const r = await api.recordBulkPayment(clientId, amt, bulkNotes || undefined);
      show(`Payment recorded · ${r.allocations.length} order${r.allocations.length !== 1 ? 's' : ''}${r.settledCount ? `, ${r.settledCount} settled` : ''}`, 'success');
      setBulkOpen(false);
      await load();
    } catch (err: any) {
      show(err?.response?.data?.message || 'Failed to record payment', 'error');
    } finally {
      setBulkSubmitting(false);
    }
  };

  // Mirror the backend FIFO allocation for the live preview as the user types.
  const previewAllocations = (amount: number, list: any[]) => {
    const sorted = [...list]
      .filter(c => +((c.totalPrice ?? 0) - (c.amountPaid ?? 0)).toFixed(3) > 0)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const out: Array<{ id: number; applied: number; remaining: number; settled: boolean }> = [];
    let leftover = amount;
    for (const c of sorted) {
      if (leftover <= 0) break;
      const rem = +((c.totalPrice ?? 0) - (c.amountPaid ?? 0)).toFixed(3);
      const applied = Math.min(rem, leftover);
      out.push({ id: c.id, applied: +applied.toFixed(3), remaining: rem, settled: applied + 1e-6 >= rem });
      leftover = +(leftover - applied).toFixed(3);
    }
    return { allocations: out, leftover: +leftover.toFixed(3) };
  };

  const submitPayment = async () => {
    if (!payTarget) return;
    const amt = parseFloat(payAmount);
    if (!(amt > 0)) { show('Enter a positive amount', 'error'); return; }
    setPaying(true);
    try {
      await api.recordPayment(payTarget.id, amt, payNotes || undefined);
      show('Payment recorded', 'success');
      setPayTarget(null);
      await load();
    } catch (err: any) {
      show(err?.response?.data?.message || 'Failed to record payment', 'error');
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.flex, styles.center]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const client    = data?.client;
  const totals    = data?.totals    || { ordersCount: 0, totalTaken: 0, totalPaid: 0, outstanding: 0 };
  const commandes = data?.commandes || [];

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title={client?.name ?? 'Client credit'}
        subtitle={`${totals.ordersCount} credit order${totals.ordersCount !== 1 ? 's' : ''}`}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.primary} />
        }
      >
        {/* Totals strip */}
        <View style={styles.totalsRow}>
          <Stat label="Taken"       value={fmtTND(totals.totalTaken)}  tone="indigo"   />
          <Stat label="Paid"        value={fmtTND(totals.totalPaid)}   tone="emerald"  />
          <Stat label="Outstanding" value={fmtTND(totals.outstanding)} tone="amber"    />
        </View>

        {/* Bulk-payment trigger — spreads one amount across multiple orders (FIFO) */}
        {totals.outstanding > 0 && (
          <TouchableOpacity style={styles.bulkBtn} onPress={openBulk} activeOpacity={0.85}>
            <Ionicons name="cash" size={16} color="#fff" />
            <Text style={styles.bulkBtnText}>Record payment</Text>
            <Text style={styles.bulkBtnSub}>{fmtTND(totals.outstanding)} outstanding</Text>
          </TouchableOpacity>
        )}

        {/* Commandes */}
        {commandes.length === 0 ? (
          <View style={{ marginTop: 24 }}>
            <EmptyState icon="cash-outline" title="No credit" subtitle="This client has no open credit orders" />
          </View>
        ) : commandes.map((c: any) => {
          const remaining = +((c.totalPrice ?? 0) - (c.amountPaid ?? 0)).toFixed(3);
          const tone = STATUS_TONE[c.status] ?? { bg: colors.slate100, fg: colors.slate500 };
          return (
            <Card key={c.id} style={styles.commandeCard} padding={14}>
              <View style={styles.cardTop}>
                <Text style={styles.orderId}>#{c.id}</Text>
                <View style={[styles.statusBadge, { backgroundColor: tone.bg }]}>
                  <Text style={[styles.statusText, { color: tone.fg }]}>{String(c.status).replace('_', ' ')}</Text>
                </View>
                <Text style={styles.cardDate}>{fmtDate(c.date)}</Text>
              </View>

              <View style={styles.amountsRow}>
                <Amount label="Total"     value={fmtTND(c.totalPrice ?? 0)} fg={colors.slate700} />
                <Amount label="Paid"      value={fmtTND(c.amountPaid ?? 0)} fg="#047857" />
                <Amount label="Remaining" value={fmtTND(remaining)}         fg={remaining > 0 ? '#b45309' : '#047857'} />
              </View>

              {c.payments?.length > 0 && (
                <View style={styles.paymentsBlock}>
                  <Text style={styles.paymentsHead}>Payments</Text>
                  {c.payments.map((p: any) => (
                    <View key={p.id} style={styles.payRow}>
                      <Text style={styles.payMeta} numberOfLines={1}>
                        {fmtDate(p.date)} · {p.user?.name ?? '—'}{p.notes ? ` · ${p.notes}` : ''}
                      </Text>
                      <Text style={styles.payAmount}>{fmtTND(p.amount)}</Text>
                    </View>
                  ))}
                </View>
              )}

              {remaining > 0 ? (
                <TouchableOpacity style={styles.payBtn} onPress={() => openPay(c)} activeOpacity={0.85}>
                  <Ionicons name="cash" size={14} color="#fff" />
                  <Text style={styles.payBtnText}>Payment</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.paidPill}>
                  <Ionicons name="checkmark-circle" size={14} color="#047857" />
                  <Text style={styles.paidPillText}>Fully paid</Text>
                </View>
              )}
            </Card>
          );
        })}
      </ScrollView>

      {/* Record-payment modal */}
      <Modal
        visible={!!payTarget}
        transparent
        statusBarTranslucent
        animationType="slide"
        onRequestClose={() => setPayTarget(null)}
      >
        <View style={[styles.modalWrap, { paddingBottom: keyboardHeight }]}>
          <View style={[styles.modalCard, { paddingBottom: Math.max(insets.bottom, 16) + 4 }]}>
            <Text style={styles.modalTitle}>Record payment — Order #{payTarget?.id}</Text>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 4 }}>
              {payTarget && (
                <View style={styles.modalSummary}>
                  <Text style={styles.modalSummaryRow}>Total: <Text style={{ fontWeight: '700' }}>{fmtTND(payTarget.totalPrice ?? 0)}</Text></Text>
                  <Text style={styles.modalSummaryRow}>Paid:  <Text style={{ fontWeight: '700', color: '#047857' }}>{fmtTND(payTarget.amountPaid ?? 0)}</Text></Text>
                  <Text style={styles.modalSummaryRow}>Remaining: <Text style={{ fontWeight: '700', color: '#b45309' }}>{fmtTND((payTarget.totalPrice ?? 0) - (payTarget.amountPaid ?? 0))}</Text></Text>
                </View>
              )}

              <Text style={styles.label}>Amount (TND) *</Text>
              <TextInput
                value={payAmount}
                onChangeText={setPayAmount}
                keyboardType="decimal-pad"
                placeholder="0.000"
                style={styles.input}
              />
              <Text style={styles.label}>Notes (optional)</Text>
              <TextInput
                value={payNotes}
                onChangeText={setPayNotes}
                placeholder="e.g. cash on delivery"
                style={styles.input}
              />
            </ScrollView>

            <View style={styles.modalBtns}>
              <TouchableOpacity onPress={() => setPayTarget(null)} style={[styles.modalBtn, styles.modalCancel]} activeOpacity={0.7}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={submitPayment} disabled={paying} style={[styles.modalBtn, styles.modalConfirm]} activeOpacity={0.85}>
                <Text style={styles.modalConfirmText}>{paying ? 'Recording…' : 'Record'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Bulk-payment modal — distributes one sum across the client's credit (FIFO) */}
      <Modal
        visible={bulkOpen}
        transparent
        statusBarTranslucent
        animationType="slide"
        onRequestClose={() => setBulkOpen(false)}
      >
        <View style={[styles.modalWrap, { paddingBottom: keyboardHeight }]}>
          <View style={[styles.modalCard, { paddingBottom: Math.max(insets.bottom, 16) + 4 }]}>
            <Text style={styles.modalTitle}>Record payment — {client?.name ?? 'Client'}</Text>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 4 }}>
              <View style={styles.modalSummary}>
                <Text style={styles.modalSummaryRow}>
                  Outstanding: <Text style={{ fontWeight: '700', color: '#b45309' }}>{fmtTND(totals.outstanding)}</Text>
                </Text>
                <Text style={[styles.modalSummaryRow, { fontSize: 11, color: colors.slate500 }]}>
                  Applied oldest-first.
                </Text>
              </View>

              <Text style={styles.label}>Amount (TND) *</Text>
              <TextInput
                value={bulkAmount}
                onChangeText={setBulkAmount}
                keyboardType="decimal-pad"
                placeholder="0.000"
                style={styles.input}
              />

              {/* Live preview */}
              {(() => {
                const amt = parseFloat(bulkAmount);
                if (!(amt > 0)) return null;
                const { allocations, leftover } = previewAllocations(amt, commandes);
                return (
                  <View style={styles.previewBlock}>
                    <Text style={styles.previewHead}>Will be applied to</Text>
                    {allocations.length === 0 ? (
                      <Text style={styles.previewEmpty}>Nothing to allocate.</Text>
                    ) : allocations.map(a => (
                      <View key={a.id} style={styles.previewRow}>
                        <Text style={styles.previewMeta}>
                          #{a.id} {a.settled ? <Text style={{ color: '#047857', fontWeight: '700' }}>· settled</Text> : null}
                        </Text>
                        <Text style={styles.previewAmount}>
                          {fmtTND(a.applied)}<Text style={styles.previewOf}>{a.settled ? '' : ` / ${fmtTND(a.remaining)}`}</Text>
                        </Text>
                      </View>
                    ))}
                    {leftover > 0 && (
                      <Text style={styles.previewLeftover}>
                        {fmtTND(leftover)} exceeds outstanding — adjust the amount.
                      </Text>
                    )}
                  </View>
                );
              })()}

              <Text style={styles.label}>Notes (optional)</Text>
              <TextInput
                value={bulkNotes}
                onChangeText={setBulkNotes}
                placeholder="e.g. cash from delivery run"
                style={styles.input}
              />
            </ScrollView>

            <View style={styles.modalBtns}>
              <TouchableOpacity onPress={() => setBulkOpen(false)} style={[styles.modalBtn, styles.modalCancel]} activeOpacity={0.7}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={submitBulk} disabled={bulkSubmitting} style={[styles.modalBtn, styles.modalConfirm]} activeOpacity={0.85}>
                <Text style={styles.modalConfirmText}>{bulkSubmitting ? 'Recording…' : 'Record'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const TONE: Record<string, { bg: string; fg: string }> = {
  indigo : { bg: '#eef2ff', fg: '#3730a3' },
  emerald: { bg: '#d1fae5', fg: '#047857' },
  amber  : { bg: '#fef3c7', fg: '#b45309' },
};
const Stat = ({ label, value, tone }: { label: string; value: string; tone: keyof typeof TONE }) => {
  const t = TONE[tone];
  return (
    <View style={[styles.statCard, { backgroundColor: t.bg }]}>
      <Text style={[styles.statLabel, { color: t.fg }]}>{label}</Text>
      <Text style={[styles.statValue, { color: t.fg }]}>{value}</Text>
    </View>
  );
};

const Amount = ({ label, value, fg }: { label: string; value: string; fg: string }) => (
  <View style={{ flex: 1 }}>
    <Text style={styles.amountLabel}>{label}</Text>
    <Text style={[styles.amountValue, { color: fg }]}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 16, paddingBottom: 24 },

  totalsRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  statCard: {
    flex: 1, padding: 10, borderRadius: radius.md, alignItems: 'center',
  },
  statLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
  statValue: { fontSize: 13, fontWeight: '800', marginTop: 3 },

  commandeCard: { marginBottom: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  orderId: { fontSize: 12, fontWeight: '800', color: colors.slate500 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  statusText: { fontSize: 10, fontWeight: '700', textTransform: 'capitalize' },
  cardDate: { marginLeft: 'auto', fontSize: 11, color: colors.slate400 },

  amountsRow: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  amountLabel: { fontSize: 10, color: colors.slate400, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  amountValue: { fontSize: 13, fontWeight: '800', marginTop: 2 },

  paymentsBlock: { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.slate100 },
  paymentsHead: { fontSize: 10, fontWeight: '700', color: colors.slate400, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 4 },
  payRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 2 },
  payMeta: { fontSize: 11, color: colors.slate500, flex: 1, marginRight: 8 },
  payAmount: { fontSize: 12, fontWeight: '700', color: '#047857' },

  payBtn: {
    flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 10,
    marginTop: 10,
  },
  payBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },

  paidPill: {
    flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#d1fae5', borderRadius: radius.md, paddingVertical: 10, marginTop: 10,
  },
  paidPillText: { color: '#047857', fontWeight: '700', fontSize: 13 },

  // Modal
  modalWrap: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  
  modalCard: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, ...shadow.card,
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: colors.slate800, marginBottom: 12 },
  modalSummary: { backgroundColor: colors.slate100, borderRadius: radius.md, padding: 10, marginBottom: 12 },
  modalSummaryRow: { fontSize: 13, color: colors.slate700, marginVertical: 2 },
  label: { fontSize: 11, color: colors.slate500, fontWeight: '700', marginBottom: 4, marginTop: 6 },
  input: {
    borderWidth: 1, borderColor: colors.slate200, borderRadius: radius.md,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.slate800,
    backgroundColor: colors.slate100,
  },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 16 },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: radius.md, alignItems: 'center' },
  modalCancel: { backgroundColor: colors.slate100 },
  modalCancelText: { color: colors.slate700, fontWeight: '700' },
  modalConfirm: { backgroundColor: colors.primary },
  modalConfirmText: { color: '#fff', fontWeight: '700' },

  // Bulk payment trigger
  bulkBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.primary, borderRadius: radius.md,
    paddingHorizontal: 14, paddingVertical: 12, marginBottom: 14,
  },
  bulkBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  bulkBtnSub : { color: 'rgba(255,255,255,0.78)', fontSize: 11, fontWeight: '700', marginLeft: 'auto' },

  // Live preview inside bulk modal
  previewBlock : { marginTop: 12, backgroundColor: colors.slate100, borderRadius: radius.md, padding: 10 },
  previewHead  : { fontSize: 10, fontWeight: '700', color: colors.slate500, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6 },
  previewEmpty : { fontSize: 12, color: colors.slate500 },
  previewRow   : { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 3 },
  previewMeta  : { fontSize: 12, color: colors.slate700, fontWeight: '700' },
  previewAmount: { fontSize: 12, color: colors.slate800, fontWeight: '800' },
  previewOf    : { fontWeight: '500', color: colors.slate400 },
  previewLeftover: { marginTop: 6, fontSize: 11, color: '#b91c1c', fontWeight: '700' },
});
