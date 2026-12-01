import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, ActivityIndicator,
  TouchableOpacity, Linking, Platform, Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { Commande } from '../types';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';
import { useTranslation } from '../i18n/LanguageProvider';
import { colors } from '../theme';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Card } from '../ui/Card';
import { StatusBadge } from '../ui/StatusBadge';
import { PrimaryButton } from '../ui/PrimaryButton';
import { PrinterPickerModal } from '../printing/PrinterPickerModal';
import {
  printCommande, getSavedPrinter, savePrinter, NoPrinterError, SavedPrinter,
} from '../printing/printerService';


export const CommandeDetailScreen = ({ route, navigation }: any) => {
  const { id } = route.params;
  const { show } = useToast();
  const { user } = useAuth();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();


  const [commande, setCommande] = useState<Commande | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);


  const [completeOpen, setCompleteOpen] = useState(false);
  const [pendingMode, setPendingMode]   = useState<'cash' | 'credit'>('cash');
  // Printing
  const [companyName, setCompanyName] = useState<string | undefined>(undefined);
  const [savedPrinter, setSavedPrinter] = useState<SavedPrinter | null>(null);
  const [printing, setPrinting] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);

  const load = async () => {
    try {
      const data = await api.getCommandeById(id);
      setCommande(data);
    } catch {
      show(t('orderDetail.loadFailed'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  // The company name heads the printed ticket; fall back to a generic title if
  // the lookup fails so printing is never blocked on it.
  useEffect(() => {
    if (!user?.companyId) return;
    api.getCompanyById(user.companyId)
      .then(c => setCompanyName(c.name))
      .catch(() => { /* silent — ticket falls back to "DAWARJI" */ });
  }, [user?.companyId]);

  useEffect(() => { getSavedPrinter().then(setSavedPrinter); }, []);

  // Sends the ticket to `printer`, or to the saved printer when omitted. If no
  // printer is configured yet, opens the picker instead of erroring.
  const sendToPrinter = async (printer?: SavedPrinter) => {
    if (!commande) return;
    try {
      setPrinting(true);
      await printCommande(commande, companyName, printer);
      show(t('orderDetail.ticketSent'), 'success');
    } catch (e: any) {
      if (e instanceof NoPrinterError) { setPickerVisible(true); return; }
      show(e?.message || t('orderDetail.printFailed'), 'error');
    } finally {
      setPrinting(false);
    }
  };

  const handleSelectPrinter = async (printer: SavedPrinter) => {
    await savePrinter(printer);
    setSavedPrinter(printer);
    setPickerVisible(false);
    sendToPrinter(printer); // print right after the user picks one
  };

  const updateStatus = async (status: string, msg: string, paymentMode?: 'cash' | 'credit') => {
    try {
      setUpdating(true);
      await api.updateCommandeStatus(id, status, paymentMode);
      show(msg, 'success');
      await load();
    } catch {
      show(t('orderDetail.updateFailed'), 'error');
    } finally {
      setUpdating(false);
    }
  };

  const openCompleteModal = () => {
    const current = ((commande as any)?.paymentMode === 'credit' ? 'credit' : 'cash') as 'cash' | 'credit';
    setPendingMode(current);
    setCompleteOpen(true);
  };

  const confirmComplete = async () => {
    setCompleteOpen(false);
    await updateStatus('completed', t('orders.deliveryCompleted'), pendingMode);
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
        <ScreenHeader title={t('orderDetail.notFoundHeader')} onBack={() => navigation.goBack()} />
        <Text style={styles.errorText}>{t('orderDetail.notFound')}</Text>
      </View>
    );
  }

  const total = Number(commande.totalPrice).toFixed(3);

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title={t('orders.orderNum', { id: commande.id })}
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Status hero */}
        <Card style={styles.hero} padding={18}>
          <Text style={styles.heroLabel}>{t('orderDetail.status')}</Text>
          <View style={{ marginVertical: 6 }}>
            <StatusBadge status={commande.status} />
          </View>
          <Text style={styles.heroDate}>{t('orderDetail.dateLabel', { date: commande.date })}</Text>
        </Card>

        {/* Client */}
        <Text style={styles.section}>{t('common.client')}</Text>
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
              <Text style={styles.navigateText}>{t('orderDetail.navigate')}</Text>
            </TouchableOpacity>
          ) : null}
        </Card>

        {/* Products */}
        {commande.commandeProduits && commande.commandeProduits.length > 0 ? (
          <>
            <Text style={styles.section}>{t('orderDetail.items', { count: commande.commandeProduits.length })}</Text>
            <Card padding={0}>
              {commande.commandeProduits.map((cp, i) => {
                const unitPrice = cp.unitPriceTtc ?? cp.produit?.unitPriceTtc ?? cp.unitPrice ?? cp.produit?.unitPrice;
                const taxes = cp.produit?.taxes || [];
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
                        {cp.produit?.productName || t('common.productNum', { id: cp.produitId })}
                      </Text>
                      {unitPrice != null ? (
                        <Text style={styles.itemUnit}>
                          {t('common.perUnitTtc', { price: Number(unitPrice).toFixed(3), qty: cp.quantity })}
                        </Text>
                      ) : (
                        <Text style={styles.itemUnit}>×{cp.quantity}</Text>
                      )}
                      {taxes.length > 0 ? (
                        <Text style={styles.itemTaxes}>
                          {taxes.map(tax => `${tax.name} ${Number(tax.rate).toFixed(2)}%`).join(' · ')}
                        </Text>
                      ) : null}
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
            <Text style={styles.section}>{t('orderDetail.notes')}</Text>
            <Card padding={14}>
              <Text style={styles.description}>{commande.description}</Text>
            </Card>
          </>
        ) : null}

        {/* Total */}
        <Card style={styles.totalCard} padding={16}>
          <Text style={styles.totalLabel}>{t('common.totalTtc')}</Text>
          <Text style={styles.totalValue}>{total} TND</Text>
        </Card>

        {/* Print — blocked until the order is completed, since the final
            paymentMode (cash vs credit) can still change at delivery and the
            ticket reflects it. */}
        {(() => {
          const isCompleted = commande.status === 'completed';
          const printDisabled = printing || !isCompleted;
          return (
            <>
              <TouchableOpacity
                style={[styles.printBtn, printDisabled && styles.printBtnDisabled]}
                activeOpacity={0.85}
                onPress={() => sendToPrinter()}
                disabled={printDisabled}
              >
                {printing ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <>
                    <Ionicons
                      name="print-outline"
                      size={18}
                      color={isCompleted ? colors.primary : colors.slate400}
                    />
                    <Text style={[styles.printText, !isCompleted && styles.printTextDisabled]}>
                      {t('orderDetail.printTicket')}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
              {isCompleted ? (
                <TouchableOpacity onPress={() => setPickerVisible(true)} activeOpacity={0.7}>
                  <Text style={styles.printerLine}>
                    {savedPrinter ? t('orderDetail.printerLabel', { name: savedPrinter.name }) : t('orderDetail.noPrinter')}
                    <Text style={styles.printerChange}>  ·  {t('orderDetail.change')}</Text>
                  </Text>
                </TouchableOpacity>
              ) : (
                <Text style={styles.printerLine}>
                  {t('orderDetail.printAfterComplete')}
                </Text>
              )}
            </>
          );
        })()}

        {/* Actions */}
        {commande.status === 'pending' && (
          <PrimaryButton
            label={t('orders.startDelivery')}
            testID="commandeDetail.startDeliveryButton"
            onPress={() => updateStatus('in_progress', t('orders.deliveryStarted'))}
            loading={updating}
            style={{ marginTop: 8 }}
          />
        )}
        {commande.status === 'in_progress' && (
          <PrimaryButton
            label={t('orderDetail.markDelivered')}
            testID="commandeDetail.markDeliveredButton"
            onPress={openCompleteModal}
            loading={updating}
            variant="success"
            style={{ marginTop: 8 }}
          />
        )}
      </ScrollView>
       
      <PrinterPickerModal
        visible={pickerVisible}
        currentAddress={savedPrinter?.address}
        onClose={() => setPickerVisible(false)}
        onSelect={handleSelectPrinter}
      />

      {/* Confirm delivery — choose final payment mode (client may change their mind) */}
      <Modal
        visible={completeOpen}
        transparent
        statusBarTranslucent
        animationType="slide"
        onRequestClose={() => setCompleteOpen(false)}
      >
        <View style={styles.modalWrap}>
          <View style={[styles.modalCard, { paddingBottom: Math.max(insets.bottom, 16) + 4 }]}>
            <Text style={styles.modalTitle}>{t('orderDetail.modalTitle', { id: commande.id })}</Text>
            <Text style={styles.modalSubtitle}>{t('orderDetail.modalSubtitle')}</Text>

            <View style={styles.modeRow}>
              {(['cash', 'credit'] as const).map(m => {
                const selected = pendingMode === m;
                return (
                  <TouchableOpacity
                    key={m}
                    activeOpacity={0.85}
                    onPress={() => setPendingMode(m)}
                    testID={m === 'cash' ? 'commandeDetail.cashOption' : 'commandeDetail.creditOption'}
                    accessibilityLabel={m === 'cash' ? 'commandeDetail.cashOption' : 'commandeDetail.creditOption'}
                    style={[styles.modeBtn, selected && styles.modeBtnSelected]}
                  >
                    <Ionicons
                      name={m === 'cash' ? 'cash' : 'card'}
                      size={16}
                      color={selected ? colors.primary : colors.slate500}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.modeLabel, selected && styles.modeLabelSelected]}>
                        {m === 'cash' ? t('orderDetail.cash') : t('orderDetail.credit')}
                      </Text>
                      <Text style={styles.modeSub}>
                        {m === 'cash' ? t('orderDetail.cashSub') : t('orderDetail.creditSub')}
                      </Text>
                    </View>
                    {selected && <Ionicons name="checkmark-circle" size={18} color={colors.primary} />}
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.modalBtns}>
              <TouchableOpacity
                onPress={() => setCompleteOpen(false)}
                style={[styles.modalBtn, styles.modalCancel]}
                activeOpacity={0.7}
              >
                <Text style={styles.modalCancelText}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={confirmComplete}
                disabled={updating}
                testID="commandeDetail.confirmDeliveryButton"
                accessibilityLabel="commandeDetail.confirmDeliveryButton"
                style={[styles.modalBtn, styles.modalConfirm]}
                activeOpacity={0.85}
              >
                <Text style={styles.modalConfirmText}>{updating ? t('orderDetail.completing') : t('orderDetail.confirmDelivery')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  itemTaxes: { fontSize: 11, color: colors.primary, marginTop: 3 },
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

  printBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, marginTop: 16, paddingVertical: 13,
    borderRadius: 12, backgroundColor: colors.primarySoft,
    borderWidth: 1, borderColor: colors.primary,
  },
  printBtnDisabled: {
    backgroundColor: colors.slate200,
    borderColor: colors.slate300,
    borderStyle: 'dashed',
    opacity: 0.80,
  },
  printText: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  printTextDisabled: { color: colors.slate400 },
  printerLine: { textAlign: 'center', fontSize: 12, color: colors.slate400, marginTop: 8 },
  printerChange: { color: colors.primary, fontWeight: '700' },

  // Complete-delivery confirmation modal
  modalWrap: {
    flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20,
  },
  modalTitle   : { fontSize: 16, fontWeight: '800', color: colors.slate800 },
  modalSubtitle: { fontSize: 12, color: colors.slate500, marginTop: 4, marginBottom: 14 },

  modeRow: { gap: 8 },
  modeBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 14, paddingVertical: 12,
    borderRadius: 14, borderWidth: 1, borderColor: colors.slate200,
    backgroundColor: colors.slate100,
  },
  modeBtnSelected: {
    borderColor: colors.primary, backgroundColor: colors.primarySoft,
  },
  modeLabel        : { fontSize: 14, fontWeight: '800', color: colors.slate700 },
  modeLabelSelected: { color: colors.primary },
  modeSub          : { fontSize: 11, color: colors.slate500, marginTop: 1 },

  modalBtns   : { flexDirection: 'row', gap: 10, marginTop: 18 },
  modalBtn    : { flex: 1, paddingVertical: 12, borderRadius: 14, alignItems: 'center' },
  modalCancel : { backgroundColor: colors.slate100 },
  modalCancelText : { color: colors.slate700, fontWeight: '700' },
  modalConfirm    : { backgroundColor: colors.primary },
  modalConfirmText: { color: '#fff', fontWeight: '700' },
});
