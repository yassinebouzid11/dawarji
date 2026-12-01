import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card } from './Card';
import { colors, radius } from '../theme';

interface Props {
  label: string;
  value: string | number;
  sub?: string;
  icon: keyof typeof Ionicons.glyphMap;
  accent?: string;
}

export const KpiCard = ({ label, value, sub, icon, accent = colors.primary }: Props) => (
  <Card style={styles.card} padding={14}>
    <View style={[styles.iconBubble, { backgroundColor: accent }]}>
      <Ionicons name={icon} size={16} color="#fff" />
    </View>
    <Text style={styles.label}>{label}</Text>
    <Text style={styles.value} numberOfLines={1}>{value}</Text>
    {sub ? <Text style={styles.sub}>{sub}</Text> : null}
  </Card>
);

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 140,
  },
  iconBubble: {
    width: 36, height: 36, borderRadius: radius.md,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 10,
  },
  label: {
    fontSize: 10, fontWeight: '700', color: colors.slate400,
    letterSpacing: 1, marginBottom: 2, textTransform: 'uppercase',
  },
  value: {
    fontSize: 20, fontWeight: '700', color: colors.slate800,
  },
  sub: { fontSize: 11, color: colors.slate400, marginTop: 3 },
});
