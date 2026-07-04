import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSubscription } from '../contexts/SubscriptionContext';
import { useTranslation } from '../i18n/LanguageProvider';

const WARN_DAYS = 7;

/**
 * Slim banner shown above the tab content when the subscription needs attention:
 *   trial / active+soon → amber
 *   grace               → amber (read-only)
 * Nothing while healthy or while expired (the BlockedScreen takes over then).
 */
export const SubscriptionBanner = () => {
  const { subscription } = useSubscription();
  const { t } = useTranslation();
  if (!subscription) return null;
  const { status, daysLeft } = subscription;

  let label: string | null = null;
  if (status === 'trial') {
    label = t('subscription.bannerTrial', { days: Math.max(0, daysLeft) });
  } else if (status === 'active' && daysLeft <= WARN_DAYS) {
    label = t('subscription.bannerExpiring', { days: Math.max(0, daysLeft) });
  } else if (status === 'grace') {
    label = t('subscription.bannerGrace');
  }
  if (!label) return null;

  return (
    <View style={styles.wrap}>
      <Ionicons name="information-circle" size={14} color="#b45309" />
      <Text style={styles.text}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#fef3c7',
    borderBottomWidth: 1, borderBottomColor: '#fde68a',
    paddingHorizontal: 16, paddingVertical: 8,
  },
  text: {
    color: '#b45309', fontSize: 12, fontWeight: '700',
  },
});
