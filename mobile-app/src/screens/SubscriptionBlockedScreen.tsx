import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useTranslation } from '../i18n/LanguageProvider';
import { colors, radius, shadow } from '../theme';

export const SubscriptionBlockedScreen = () => {
  const { logout } = useAuth();
  const { subscription, refresh, loading } = useSubscription();
  const { t } = useTranslation();

  const status = subscription?.status ?? 'missing';
  const title  =
    status === 'expired'   ? t('subscription.blockedExpired') :
    status === 'cancelled' ? t('subscription.blockedCancelled') :
                             t('subscription.blockedNone');
  const body  = t('subscription.blockedBody');

  const onLogout = () =>
    Alert.alert(t('subscription.signOut'), t('subscription.signOutConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('subscription.signOut'), style: 'destructive', onPress: () => logout() },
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
          <Text style={styles.btnText}>{loading ? t('subscription.checking') : t('subscription.tryAgain')}</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={onLogout} style={styles.logout} activeOpacity={0.7}>
          <Text style={styles.logoutText}>{t('subscription.signOut')}</Text>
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
