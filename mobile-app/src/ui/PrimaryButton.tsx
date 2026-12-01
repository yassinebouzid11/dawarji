import React from 'react';
import {
  TouchableOpacity, Text, StyleSheet, ActivityIndicator,
  ViewStyle, StyleProp,
} from 'react-native';
import { colors, radius, shadow } from '../theme';

type Variant = 'primary' | 'secondary' | 'danger' | 'success';

interface Props {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: Variant;
  style?: StyleProp<ViewStyle>;
  fullWidth?: boolean;
  testID?: string;
}

const variantBg: Record<Variant, string> = {
  primary  : colors.primary,
  secondary: colors.slate100,
  danger   : colors.danger,
  success  : colors.success,
};

const variantText: Record<Variant, string> = {
  primary  : colors.white,
  secondary: colors.slate700,
  danger   : colors.white,
  success  : colors.white,
};

export const PrimaryButton = ({
  label, onPress, loading, disabled, variant = 'primary', style, fullWidth = true, testID,
}: Props) => {
  const isDisabled = disabled || loading;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.85}
      testID={testID}
      accessibilityLabel={testID}
      accessible={true}
      style={[
        styles.btn,
        { backgroundColor: variantBg[variant] },
        variant === 'primary' && shadow.brand,
        fullWidth && { alignSelf: 'stretch' },
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variantText[variant]} />
      ) : (
        <Text style={[styles.label, { color: variantText[variant] }]}>{label}</Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  btn: {
    paddingVertical  : 14,
    paddingHorizontal: 18,
    borderRadius     : radius.md,
    alignItems       : 'center',
    justifyContent   : 'center',
  },
  label   : { fontSize: 15, fontWeight: '700' },
  disabled: { opacity: 0.5 },
});
