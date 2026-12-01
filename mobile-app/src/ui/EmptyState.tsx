import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../theme';

interface Props {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
}

export const EmptyState = ({ icon = 'cube-outline', title, subtitle }: Props) => (
  <View style={styles.wrap}>
    <View style={styles.iconWrap}>
      <Ionicons name={icon} size={28} color={colors.slate400} />
    </View>
    <Text style={styles.title}>{title}</Text>
    {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  wrap: {
    paddingVertical: 60,
    alignItems     : 'center',
    justifyContent : 'center',
  },
  iconWrap: {
    width: 64, height: 64, borderRadius: radius.lg,
    backgroundColor: colors.slate100,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 15, fontWeight: '600', color: colors.slate700, marginBottom: 4,
  },
  subtitle: { fontSize: 13, color: colors.slate400 },
});
