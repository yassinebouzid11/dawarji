import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity, ActivityIndicator,
  ScrollView, Linking, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../theme';
import {
  SavedPrinter, listPairedPrinters, ensureBluetoothPermission,
} from './printerService';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface Props {
  visible: boolean;
  currentAddress?: string;
  onClose: () => void;
  onSelect: (printer: SavedPrinter) => void;
}

// Opens the system Bluetooth settings so the user can pair a printer. On Android
// this must go through an intent action (sendIntent) — openURL can't launch it.
// Falls back to the app's settings page if no activity handles the intent.
const openBluetoothSettings = () => {
  if (Platform.OS === 'android') {
    Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS').catch(() => Linking.openSettings());
  } else {
    Linking.openURL('App-Prefs:Bluetooth').catch(() => Linking.openSettings());
  }
};

export const PrinterPickerModal = ({ visible, currentAddress, onClose, onSelect }: Props) => {
  const [loading, setLoading] = useState(false);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [printers, setPrinters] = useState<SavedPrinter[]>([]);

    const insets = useSafeAreaInsets();

  const scan = useCallback(async () => {
    setLoading(true);
    setError(null);
    setDenied(false);
    try {
      const ok = await ensureBluetoothPermission();
      if (!ok) { setDenied(true); return; }
      setPrinters(await listPairedPrinters());
    } catch (e: any) {
      setError(e?.message || 'Could not list devices');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) scan();
  }, [visible, scan]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.wrap}>
        <View style={[styles.card, { paddingBottom: Math.max(insets.bottom, 16) + 4 }]}>
          <View style={styles.header}>
            <Text style={styles.title}>Select printer</Text>
            <TouchableOpacity onPress={scan} hitSlop={8} disabled={loading}>
              <Ionicons name="refresh" size={20} color={loading ? colors.slate300 : colors.primary} />
            </TouchableOpacity>
          </View>
          <Text style={styles.subtitle}>Paired Bluetooth devices</Text>

          {loading ? (
            <View style={styles.center}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.hint}>Scanning…</Text>
            </View>
          ) : denied ? (
            <View style={styles.center}>
              <Ionicons name="bluetooth" size={28} color={colors.slate400} />
              <Text style={styles.hint}>Bluetooth permission denied.</Text>
              <TouchableOpacity onPress={() => Linking.openSettings()}>
                <Text style={styles.link}>Open app settings</Text>
              </TouchableOpacity>
            </View>
          ) : error ? (
            <View style={styles.center}>
              <Ionicons name="alert-circle-outline" size={28} color={colors.danger} />
              <Text style={styles.hint}>{error}</Text>
            </View>
          ) : printers.length === 0 ? (
            <View style={styles.center}>
              <Ionicons name="print-outline" size={28} color={colors.slate400} />
              <Text style={styles.hint}>No paired devices found.</Text>
              <Text style={styles.hintSmall}>
                Pair your printer once in your phone's Bluetooth settings, then refresh.
              </Text>
              <TouchableOpacity onPress={openBluetoothSettings}>
                <Text style={styles.link}>Open Bluetooth settings</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
              {printers.map((p) => {
                const active = p.address === currentAddress;
                return (
                  <TouchableOpacity
                    key={p.address}
                    style={[styles.row, active && styles.rowActive]}
                    activeOpacity={0.7}
                    onPress={() => onSelect(p)}
                  >
                    <View style={styles.rowIcon}>
                      <Ionicons name="print" size={18} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowName}>{p.name}</Text>
                      <Text style={styles.rowAddr}>{p.address.replace(/^bt:/i, '')}</Text>
                    </View>
                    {active && <Ionicons name="checkmark-circle" size={20} color={colors.success} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.8}>
            <Text style={styles.closeText}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  card: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: 20,
    maxHeight: '75%',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 18, fontWeight: '800', color: colors.slate800 },
  subtitle: {
    fontSize: 11, fontWeight: '700', color: colors.slate400,
    letterSpacing: 1, textTransform: 'uppercase', marginTop: 4, marginBottom: 12,
  },

  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 28, gap: 8 },
  hint: { fontSize: 14, color: colors.slate500, textAlign: 'center' },
  hintSmall: { fontSize: 12, color: colors.slate400, textAlign: 'center', paddingHorizontal: 16 },
  link: { fontSize: 13, fontWeight: '700', color: colors.primary, marginTop: 4 },

  list: { marginBottom: 4 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 12, paddingHorizontal: 12,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.slate100,
    marginBottom: 8,
  },
  rowActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  rowIcon: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center', justifyContent: 'center',
  },
  rowName: { fontSize: 14, fontWeight: '600', color: colors.slate800 },
  rowAddr: { fontSize: 11, color: colors.slate400, marginTop: 2 },

  closeBtn: {
    marginTop: 12, paddingVertical: 13, borderRadius: radius.md,
    backgroundColor: colors.slate100, alignItems: 'center',
  },
  closeText: { fontSize: 14, fontWeight: '700', color: colors.slate700 },
});
