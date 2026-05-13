import React, { ReactNode } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';

interface Props {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: ReactNode;
}

export const ScreenHeader = ({ title, subtitle, onBack, right }: Props) => {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 12 }]}>
      {onBack ? (
        <TouchableOpacity onPress={onBack} style={styles.back} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.slate700} />
        </TouchableOpacity>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flexDirection : 'row',
    alignItems    : 'center',
    paddingHorizontal: 16,
    paddingBottom : 16,
    backgroundColor: colors.background,
    gap           : 10,
  },
  back: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: colors.white,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.slate200,
  },
  title: {
    fontSize  : 22,
    fontWeight: '700',
    color     : colors.slate800,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13, color: colors.slate400, marginTop: 2,
  },
});
