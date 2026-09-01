import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform,
  ActivityIndicator, TouchableOpacity, TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { Produit, Client } from '../types';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from '../i18n/LanguageProvider';
import { colors, radius, shadow } from '../theme';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Card } from '../ui/Card';
import { TextField } from '../ui/TextField';
import { PrimaryButton } from '../ui/PrimaryButton';

interface SelectedItem {
  produit: Produit;
  quantity: number;
}


const QtyInput = ({
  value, onCommit, editable,
}: { value: number; onCommit: (n: number) => void; editable: boolean }) => {
  const inputRef = useRef<TextInput>(null);
  const draftRef = useRef(String(value));
  const lastValueRef = useRef(value);

  // Push external changes (e.g. +/- buttons) into the native input.
  useEffect(() => {
    if (lastValueRef.current === value) return;
    lastValueRef.current = value;
    draftRef.current = String(value);
    inputRef.current?.setNativeProps({ text: String(value) });
  }, [value]);

  const commit = () => {
    const n = parseInt(draftRef.current, 10);
    const safe = isNaN(n) ? 0 : n;
    lastValueRef.current = safe;
    onCommit(safe);
  };

  return (
    <TextInput
      ref={inputRef}
      defaultValue={String(value)}
      onChangeText={(v) => { draftRef.current = v.replace(/[^0-9]/g, ''); }}
      onBlur={commit}
      onSubmitEditing={commit}
      keyboardType="number-pad"
      style={styles.qtyInput}
      selectTextOnFocus
      editable={editable}

    />
  );
};

export const CreateVenteScreen = ({ navigation }: any) => {
  const { show } = useToast();
  const { t } = useTranslation();
  const [clientName, setClientName] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [description, setDescription] = useState('');
  const [products, setProducts] = useState<Produit[]>([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<SelectedItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Client search/pick state. selectedClientId is non-null only when the user
  // tapped a row from the dropdown; editing the name afterwards clears it.
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [clientMatches, setClientMatches] = useState<Client[]>([]);
  const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
  const [clientSearching, setClientSearching] = useState(false);
  // Suppress the search effect for the tick where we programmatically wrote
  // the name field after a pick (otherwise it would immediately re-search).
  const justPickedRef = useRef(false);

  // Inline field errors — set on submit, cleared as the user edits the field.
  const [clientNameError, setClientNameError] = useState('');
  const [productsError,   setProductsError]   = useState('');

  useEffect(() => {
    (async () => {
      try {
        const data = await api.getProduits(1, 100);
        setProducts(data.data);
      } catch {
        show(t('createSale.loadProductsFailed'), 'error');
      } finally {
        setLoadingProducts(false);
      }
    })();
  }, []);

  // Debounced client search. Skipped right after a pick (justPickedRef).
  useEffect(() => {
    if (justPickedRef.current) {
      justPickedRef.current = false;
      return;
    }
    const q = clientName.trim();
    if (q.length < 2) {
      setClientMatches([]);
      setClientDropdownOpen(false);
      setClientSearching(false);
      return;
    }
    setClientSearching(true);
    const t = setTimeout(async () => {
      try {
        const data = await api.getClients(1, 10, q);
        setClientMatches(data.data);
        setClientDropdownOpen(data.data.length > 0);
      } catch {
        setClientMatches([]);
        setClientDropdownOpen(false);
      } finally {
        setClientSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [clientName]);

  const onClientNameChange = (v: string) => {
    setClientName(v);
    // Typing after a pick unbinds the saved id — the new value is a fresh query.
    if (selectedClientId != null) setSelectedClientId(null);
    if (clientNameError) setClientNameError('');
  };

  const pickClient = (c: Client) => {
    justPickedRef.current = true;
    setSelectedClientId(c.id);
    setClientName(c.name);
    setClientAddress(c.address ?? '');
    setClientMatches([]);
    setClientDropdownOpen(false);
  };

  const filtered = search
    ? products.filter(p => p.productName.toLowerCase().includes(search.toLowerCase()))
    : products;

  const getQty = (id: number) => selected.find(s => s.produit.id === id)?.quantity ?? 0;

  const setQty = (produit: Produit, qty: number) => {
    if (qty <= 0) {
      setSelected(prev => prev.filter(s => s.produit.id !== produit.id));
      return;
    }
    setSelected(prev => {
      const exists = prev.find(s => s.produit.id === produit.id);
      if (exists) return prev.map(s => s.produit.id === produit.id ? { ...s, quantity: qty } : s);
      return [...prev, { produit, quantity: qty }];
    });
    if (productsError) setProductsError('');
  };

  const total = selected.reduce(
    (sum, s) => sum + Number(s.produit.unitPrice) * s.quantity, 0,
  );

  const submit = async () => {
    // Mirrors venteSchema: clientName required, at least one product line.
    let nameErr = '';
    let prodErr = '';
    if (!clientName.trim())    nameErr = t('createSale.clientNameRequired');
    if (selected.length === 0) prodErr = t('createSale.selectProduct');
    setClientNameError(nameErr);
    setProductsError(prodErr);
    if (nameErr || prodErr) return;

    try {
      setSubmitting(true);
      await api.createVente({
        ...(selectedClientId != null ? { clientId: selectedClientId } : {}),
        clientName    : clientName.trim(),
        clientAddress : clientAddress.trim() || undefined,
        description   : description.trim() || undefined,
        produits      : selected.map(s => ({ produitId: s.produit.id, quantity: s.quantity })),
      });
      show(t('createSale.saleRecorded'), 'success');
      navigation.goBack();
    } catch (e: any) {
      show(e?.response?.data?.message || t('createSale.createFailed'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScreenHeader title={t('createSale.title')} onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.section}>{t('common.client')}</Text>

        {/* Searchable client picker: type to find an existing client, or just
            type a brand-new name — the backend upserts on submit. */}
        <View style={styles.clientFieldWrap}>
          <Text style={styles.clientLabel}>{t('createSale.clientNameLabel')}</Text>
          <View style={[styles.clientInputRow, clientNameError ? styles.clientInputRowError : null]}>
            <TextInput
              value={clientName}
              onChangeText={onClientNameChange}
              placeholder={t('createSale.clientSearchPlaceholder')}
              placeholderTextColor={colors.slate400}
              style={styles.clientInput}
              editable={!submitting}
              autoCorrect={false}
              autoCapitalize="words"
              testID="createVente.clientNameInput"
              accessibilityLabel="createVente.clientNameInput"
            />
            {selectedClientId != null ? (
              <View style={styles.clientPickedPill}>
                <Ionicons name="checkmark-circle" size={14} color={colors.success} />
                <Text style={styles.clientPickedText}>{t('createSale.existing')}</Text>
              </View>
            ) : clientSearching ? (
              <ActivityIndicator size="small" color={colors.slate400} />
            ) : null}
          </View>

          {clientDropdownOpen && clientMatches.length > 0 ? (
            <View style={styles.clientDropdown}>
              {clientMatches.map(c => (
                <TouchableOpacity
                  key={c.id}
                  onPress={() => pickClient(c)}
                  style={styles.clientRow}
                  activeOpacity={0.7}
                >
                  <Ionicons name="person-circle-outline" size={20} color={colors.slate400} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.clientRowName}>{c.name}</Text>
                    {c.phone || c.address ? (
                      <Text style={styles.clientRowMeta} numberOfLines={1}>
                        {[c.phone, c.address].filter(Boolean).join(' · ')}
                      </Text>
                    ) : null}
                  </View>
                </TouchableOpacity>
              ))}
              <Text style={styles.clientHint}>
                {t('createSale.reuseHint')}
              </Text>
            </View>
          ) : null}
          {clientNameError ? <Text style={styles.inlineError}>{clientNameError}</Text> : null}
        </View>
        <TextField
          label={t('createSale.addressLabel')}
          value={clientAddress}
          onChangeText={setClientAddress}
          placeholder={t('createSale.optional')}
          editable={!submitting}
          testID="createVente.addressInput"
        />
        <TextField
          label={t('createSale.noteLabel')}
          value={description}
          onChangeText={setDescription}
          placeholder={t('createSale.optional')}
          editable={!submitting}
        />

        <Text style={styles.section}>{t('createSale.productsLabel')}</Text>
        {productsError ? <Text style={styles.inlineError}>{productsError}</Text> : null}

        <View style={styles.searchWrap}>
          <Ionicons name="search" size={16} color={colors.slate400} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={t('createSale.searchProducts')}
            placeholderTextColor={colors.slate400}
            style={styles.searchInput}
            testID="createVente.productSearchInput"
            accessibilityLabel="createVente.productSearchInput"
          />
        </View>

        {loadingProducts ? (
          <ActivityIndicator color={colors.primary} style={{ marginVertical: 24 }} />
        ) : filtered.length === 0 ? (
          <Text style={styles.empty}>{t('createSale.noProducts')}</Text>
        ) : (
          filtered.map(p => {
            const qty = getQty(p.id);
            const isSelected = qty > 0;
            return (
              <Card
                key={p.id}
                padding={12}
                style={[styles.prodCard, isSelected && styles.prodCardSelected]}
              >
                <View style={styles.prodRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.prodName}>{p.productName}</Text>
                    <Text style={styles.prodPrice}>{t('createSale.perUnitPrice', { price: Number(p.unitPrice).toFixed(3) })}</Text>
                  </View>
                  <View style={styles.qtyControls}>
                    <TouchableOpacity
                      onPress={() => setQty(p, qty - 1)}
                      style={[styles.qtyBtn, qty === 0 && styles.qtyBtnDisabled]}
                      activeOpacity={0.7}
                      disabled={submitting || qty === 0}
                    >
                      <Ionicons name="remove" size={16} color={qty === 0 ? colors.slate300 : colors.primary} />
                    </TouchableOpacity>
                    <QtyInput
                      value={qty}
                      onCommit={(n) => setQty(p, n)}
                      editable={!submitting}
                    />
                    <TouchableOpacity
                      onPress={() => setQty(p, qty + 1)}
                      style={styles.qtyBtnAdd}
                      activeOpacity={0.7}
                      disabled={submitting}
                      testID="createVente.addQtyButton"
                      accessibilityLabel="createVente.addQtyButton"
                    >
                      <Ionicons name="add" size={16} color="#fff" />
                    </TouchableOpacity>
                  </View>
                </View>
              </Card>
            );
          })
        )}

        {selected.length > 0 ? (
          <Card style={styles.totalCard} padding={16}>
            <View>
              <Text style={styles.totalLabel}>{t('common.total')}</Text>
              <Text style={styles.totalSub}>{t('createSale.totalProducts', { count: selected.length })}</Text>
            </View>
            <Text style={styles.totalValue}>{total.toFixed(3)} TND</Text>
          </Card>
        ) : null}

</ScrollView>
        <PrimaryButton
          label={t('createSale.createSale')}
          onPress={submit}
          loading={submitting}
          disabled={loadingProducts}
          style={{ margin: 12 }}
          testID="createVente.createSaleButton"
        />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: 16, paddingBottom: 40 },

  section: {
    fontSize: 11, fontWeight: '700', color: colors.slate400,
    letterSpacing: 1, marginTop: 6, marginBottom: 10, marginLeft: 4,
    textTransform: 'uppercase',
  },

  searchWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 12, paddingVertical: 10, marginBottom: 12,
    backgroundColor: colors.white, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.slate200,
  },
  searchInput: { flex: 1, fontSize: 14, color: colors.slate800, paddingVertical: 0 },

  clientFieldWrap: { marginBottom: 12 },
  clientLabel: {
    fontSize: 12, fontWeight: '600', color: colors.slate600,
    marginBottom: 6, marginLeft: 4,
  },
  clientInputRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.white, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.slate200,
    paddingHorizontal: 12, paddingVertical: 10,
  },
  clientInputRowError: {
    borderColor: colors.danger,
  },
  inlineError: {
    fontSize: 11, color: colors.danger,
    marginTop: 6, marginLeft: 4, marginBottom: 4,
  },
  clientInput: {
    flex: 1, fontSize: 14, color: colors.slate800, paddingVertical: 0,
  },
  clientPickedPill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 4,
    backgroundColor: colors.primarySoft, borderRadius: 999,
  },
  clientPickedText: { fontSize: 11, fontWeight: '600', color: colors.success },
  clientDropdown: {
    marginTop: 6,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.slate200,
    overflow: 'hidden',
  },
  clientRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 12, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: colors.slate100,
  },
  clientRowName: { fontSize: 14, fontWeight: '600', color: colors.slate800 },
  clientRowMeta: { fontSize: 12, color: colors.slate400, marginTop: 2 },
  clientHint: {
    fontSize: 11, color: colors.slate400,
    paddingHorizontal: 12, paddingVertical: 8,
  },

  empty: { textAlign: 'center', color: colors.slate400, marginVertical: 16, fontSize: 13 },

  prodCard: { marginBottom: 8 },
  prodCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  prodRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  prodName: { fontSize: 14, fontWeight: '600', color: colors.slate800 },
  prodPrice: { fontSize: 12, color: colors.success, marginTop: 2 },

  qtyControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyBtn: {
    width: 34, height: 34, borderRadius: 10,
    backgroundColor: colors.white,
    borderWidth: 1, borderColor: colors.slate200,
    alignItems: 'center', justifyContent: 'center',
  },
  qtyBtnDisabled: { opacity: 0.5 },
  qtyBtnAdd: {
    width: 34, height: 34, borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
    ...shadow.brand,
  },
  qtyInput: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.slate800,
    minWidth: 50,
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 8,
    backgroundColor: colors.slate100,
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
  },

  totalCard: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.slate800, borderColor: colors.slate800,
    marginTop: 12,
  },
  totalLabel: { color: '#cbd5e1', fontSize: 13, fontWeight: '600' },
  totalSub  : { color: '#94a3b8', fontSize: 11, marginTop: 2 },
  totalValue: { color: '#fff', fontSize: 22, fontWeight: '700' },
});
