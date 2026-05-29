import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { colors, radius, shadow } from '../theme';

export const SubscriptionBlockedScreen = () => {
  const { logout } = useAuth();
  const { subscription, refresh, loading } = useSubscription();

  const status = subscription?.status ?? 'missing';
  const title  =
    status === 'expired'   ? 'Subscription expired' :
    status === 'cancelled' ? 'Subscription cancelled' :
                             'No active subscription';
  const body  =
    'Your company does not currently have an active subscription. ' +
    'Contact your administrator to renew, then tap "Try again".';

  const onLogout = () =>
    Alert.alert('Sign out', 'Sign out of the app?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => logout() },
    ]);

  return (
    <View style={styles.flex}>
      <View style={styles.card}>
        <View style={styles.iconWrap}>
          <Ionicons name="lock-closed" size={28} color="#b91c1c" />
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>{body}</Text>

        <TouchableOpacity onPress={refresh} disabled={loading} style={styles.btn} activeOpacity={0.85}>
          <Ionicons name="refresh" size={16} color="#fff" />
          <Text style={styles.btnText}>{loading ? 'Checking…' : 'Try again'}</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={onLogout} style={styles.logout} activeOpacity={0.7}>
          <Text style={styles.logoutText}>Sign out</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1, backgroundColor: colors.background,
    alignItems: 'center', justifyContent: 'center', padding: 24,
  },
  card: {
    width: '100%', maxWidth: 380,
    backgroundColor: colors.white,
    borderRadius: radius.xl, padding: 22,
    borderWidth: 1, borderColor: colors.cardBorder,
    alignItems: 'center', ...shadow.card,
  },
  iconWrap: {
    width: 60, height: 60, borderRadius: 20,
    backgroundColor: '#fee2e2',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 18, fontWeight: '800', color: colors.slate800, textAlign: 'center' },
  body : { fontSize: 13, color: colors.slate500, textAlign: 'center', marginTop: 8, marginBottom: 18, lineHeight: 18 },

  btn: {
    flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 16, paddingVertical: 12, borderRadius: radius.md,
    backgroundColor: colors.primary, alignSelf: 'stretch',
  },
  btnText: { color: '#fff', fontSize: 14, fontWeight: '700' },

  logout    : { marginTop: 14 },
  logoutText: { color: colors.slate500, fontSize: 13, fontWeight: '600' },
});
