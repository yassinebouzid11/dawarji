import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform,
  ActivityIndicator, TouchableOpacity, TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { Produit } from '../types';
import { useToast } from '../contexts/ToastContext';
import { colors, radius, shadow } from '../theme';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Card } from '../ui/Card';
import { TextField } from '../ui/TextField';
import { PrimaryButton } from '../ui/PrimaryButton';

interface SelectedItem {
  produit: Produit;
  quantity: number;
}

// Fully uncontrolled quantity input. Uses defaultValue + a ref so the parent's
// re-renders never overwrite what the user is typing. We push the parent's
// `value` into the native input only when it actually changes from outside.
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
  const [clientName, setClientName] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [description, setDescription] = useState('');
  const [products, setProducts] = useState<Produit[]>([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<SelectedItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const data = await api.getProduits(1, 100);
        setProducts(data.data);
      } catch {
        show('Failed to load products', 'error');
      } finally {
        setLoadingProducts(false);
      }
    })();
  }, []);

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
  };

  const total = selected.reduce(
    (sum, s) => sum + Number(s.produit.unitPrice) * s.quantity, 0,
  );

  const submit = async () => {
    if (!clientName.trim()) { show('Client name is required', 'warning'); return; }
    if (selected.length === 0) { show('Select at least one product', 'warning'); return; }

    try {
      setSubmitting(true);
      await api.createVente({
        clientName    : clientName.trim(),
        clientAddress : clientAddress.trim() || undefined,
        description   : description.trim() || undefined,
        produits      : selected.map(s => ({ produitId: s.produit.id, quantity: s.quantity })),
      });
      show('Sale recorded', 'success');
      navigation.goBack();
    } catch (e: any) {
      show(e?.response?.data?.message || 'Failed to create sale', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScreenHeader title="New sale" onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.section}>Client</Text>
        <TextField
          label="Client name *"
          value={clientName}
          onChangeText={setClientName}
          placeholder="Walk-in customer or company name"
          editable={!submitting}
        />
        <TextField
          label="Address"
          value={clientAddress}
          onChangeText={setClientAddress}
          placeholder="Optional"
          editable={!submitting}
        />
        <TextField
          label="Note"
          value={description}
          onChangeText={setDescription}
          placeholder="Optional"
          editable={!submitting}
        />

        <Text style={styles.section}>Products *</Text>

        <View style={styles.searchWrap}>
          <Ionicons name="search" size={16} color={colors.slate400} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search products"
            placeholderTextColor={colors.slate400}
            style={styles.searchInput}
          />
        </View>

        {loadingProducts ? (
          <ActivityIndicator color={colors.primary} style={{ marginVertical: 24 }} />
        ) : filtered.length === 0 ? (
          <Text style={styles.empty}>No products available</Text>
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
                    <Text style={styles.prodPrice}>{Number(p.unitPrice).toFixed(3)} TND/unit</Text>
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
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalSub}>{selected.length} product{selected.length !== 1 ? 's' : ''}</Text>
            </View>
            <Text style={styles.totalValue}>{total.toFixed(3)} TND</Text>
          </Card>
        ) : null}

        <PrimaryButton
          label="Create sale"
          onPress={submit}
          loading={submitting}
          disabled={loadingProducts}
          style={{ marginTop: 12 }}
        />
      </ScrollView>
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
