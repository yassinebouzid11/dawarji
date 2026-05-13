import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform,
  TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { api } from '../api';
import { useToast } from '../contexts/ToastContext';
import { colors, radius } from '../theme';
import { ScreenHeader } from '../ui/ScreenHeader';
import { TextField } from '../ui/TextField';
import { PrimaryButton } from '../ui/PrimaryButton';

type LocStatus = 'idle' | 'requesting' | 'fetching' | 'done' | 'denied' | 'error';

export const CreateDepenseScreen = ({ navigation }: any) => {
  const { show } = useToast();
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [localisation, setLocalisation] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locStatus, setLocStatus] = useState<LocStatus>('idle');
  const [submitting, setSubmitting] = useState(false);

  // Auto-detect location on mount.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        setLocStatus('requesting');
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (cancelled) return;
        if (status !== 'granted') {
          setLocStatus('denied');
          return;
        }

        setLocStatus('fetching');
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (cancelled) return;

        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(next);

        // Try reverse geocode. If it fails, we still keep the coordinates.
        try {
          const [place] = await Location.reverseGeocodeAsync({
            latitude : next.lat,
            longitude: next.lng,
          });
          if (cancelled) return;
          if (place) {
            const parts = [
              place.name && place.name !== `${place.streetNumber ?? ''} ${place.street ?? ''}`.trim() ? place.name : null,
              place.street,
              place.city || place.subregion,
              place.region,
            ].filter(Boolean);
            const pretty = parts.join(', ');
            if (pretty) setLocalisation(prev => prev || pretty);
          }
        } catch {
          /* reverse geocode optional */
        }

        setLocStatus('done');
      } catch {
        if (!cancelled) setLocStatus('error');
      }
    })();

    return () => { cancelled = true; };
  }, []);

  const retryLocation = async () => {
    // Re-run the same flow by toggling status — easiest way to re-fire useEffect-style logic
    setLocStatus('requesting');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { setLocStatus('denied'); return; }
      setLocStatus('fetching');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setCoords(next);
      try {
        const [place] = await Location.reverseGeocodeAsync({ latitude: next.lat, longitude: next.lng });
        if (place) {
          const parts = [place.street, place.city || place.subregion, place.region].filter(Boolean);
          const pretty = parts.join(', ');
          if (pretty) setLocalisation(pretty);
        }
      } catch { /* ignore */ }
      setLocStatus('done');
    } catch {
      setLocStatus('error');
    }
  };

  const submit = async () => {
    const value = parseFloat(amount.replace(',', '.'));
    if (isNaN(value) || value <= 0) {
      show('Please enter a valid amount', 'warning');
      return;
    }
    if (!description.trim()) {
      show('Description is required', 'warning');
      return;
    }
    try {
      setSubmitting(true);
      await api.createDepense({
        amount       : value,
        description  : description.trim(),
        localisation : localisation.trim() || undefined,
        latitude     : coords?.lat ?? null,
        longitude    : coords?.lng ?? null,
      });
      show('Expense added', 'success');
      navigation.goBack();
    } catch {
      show('Failed to add expense', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScreenHeader title="New expense" onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <TextField
          label="Amount (TND) *"
          value={amount}
          onChangeText={setAmount}
          placeholder="0.000"
          keyboardType="decimal-pad"
          editable={!submitting}
        />
        <TextField
          label="Description *"
          value={description}
          onChangeText={setDescription}
          placeholder="Fuel, tolls, vehicle repair..."
          editable={!submitting}
        />

        <LocationStatus
          status={locStatus}
          coords={coords}
          onRetry={retryLocation}
        />

        <TextField
          label="Location"
          value={localisation}
          onChangeText={setLocalisation}
          placeholder="Detected or manually entered"
          editable={!submitting}
        />

        <PrimaryButton
          label="Save expense"
          onPress={submit}
          loading={submitting}
          style={{ marginTop: 8 }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

// ── Location status pill ────────────────────────────────────────────────────
const LocationStatus = ({
  status, coords, onRetry,
}: {
  status: LocStatus;
  coords: { lat: number; lng: number } | null;
  onRetry: () => void;
}) => {
  if (status === 'idle') return null;

  const config: Record<LocStatus, { icon: any; bg: string; fg: string; label: string; showRetry?: boolean }> = {
    idle      : { icon: 'location-outline', bg: colors.slate100,   fg: colors.slate500, label: '' },
    requesting: { icon: 'navigate-outline', bg: colors.primarySoft, fg: colors.primary,  label: 'Requesting location permission…' },
    fetching  : { icon: 'navigate-outline', bg: colors.primarySoft, fg: colors.primary,  label: 'Detecting your location…' },
    done      : { icon: 'checkmark-circle', bg: '#d1fae5',          fg: '#047857',       label: 'Location captured' },
    denied    : { icon: 'alert-circle',     bg: '#fef3c7',          fg: '#b45309',       label: 'Permission denied — fill manually', showRetry: true },
    error     : { icon: 'alert-circle',     bg: '#fee2e2',          fg: '#b91c1c',       label: 'Couldn\'t get location',           showRetry: true },
  };

  const c = config[status];

  return (
    <View style={[styles.locPill, { backgroundColor: c.bg }]}>
      {(status === 'requesting' || status === 'fetching')
        ? <ActivityIndicator size="small" color={c.fg} />
        : <Ionicons name={c.icon} size={16} color={c.fg} />}
      <View style={{ flex: 1 }}>
        <Text style={[styles.locText, { color: c.fg }]}>{c.label}</Text>
        {status === 'done' && coords ? (
          <Text style={styles.locCoords}>
            {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
          </Text>
        ) : null}
      </View>
      {c.showRetry ? (
        <TouchableOpacity onPress={onRetry} style={styles.retryBtn}>
          <Text style={[styles.retryText, { color: c.fg }]}>Retry</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: 16, paddingBottom: 32 },

  locPill: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 12, paddingVertical: 10,
    borderRadius: radius.md,
    marginBottom: 14,
  },
  locText: { fontSize: 12, fontWeight: '600' },
  locCoords: { fontSize: 10, color: colors.slate500, marginTop: 1, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  retryBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  retryText: { fontSize: 11, fontWeight: '700', textDecorationLine: 'underline' },
});
