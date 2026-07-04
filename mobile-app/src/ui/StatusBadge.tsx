import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { statusColor } from '../theme';
import { useTranslation } from '../i18n/LanguageProvider';

export const StatusBadge = ({ status }: { status: string }) => {
  const { t } = useTranslation();
  const c = statusColor[status] ?? { bg: '#f1f5f9', text: '#475569', border: '#e2e8f0' };
  const translated = t(`common.orderStatus.${status}`);
  // Fall back to a prettified raw status if the key is missing.
  const label = (translated === `common.orderStatus.${status}`
    ? status.replace('_', ' ')
    : translated).toUpperCase();
  return (
    <View style={[styles.badge, { backgroundColor: c.bg, borderColor: c.border }]}>
      <Text style={[styles.text, { color: c.text }]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    alignSelf       : 'flex-start',
    paddingHorizontal: 8,
    paddingVertical : 3,
    borderRadius    : 999,
    borderWidth     : 1,
  },
  text: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
});
