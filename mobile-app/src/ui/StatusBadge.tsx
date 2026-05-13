import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { statusColor } from '../theme';

export const StatusBadge = ({ status }: { status: string }) => {
  const c = statusColor[status] ?? { bg: '#f1f5f9', text: '#475569', border: '#e2e8f0' };
  const label = status.replace('_', ' ').toUpperCase();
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
