import React, { ReactNode } from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { colors, radius, shadow } from '../theme';

interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  padding?: number;
}

export const Card = ({ children, style, padding = 16 }: CardProps) => (
  <View style={[styles.card, { padding }, style]}>{children}</View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor : colors.white,
    borderRadius    : radius.lg,
    borderWidth     : 1,
    borderColor     : colors.cardBorder,
    ...shadow.card,
  },
});
