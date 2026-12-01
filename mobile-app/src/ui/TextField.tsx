import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, TextInputProps, ViewStyle, StyleProp,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../theme';

interface Props extends TextInputProps {
  label?: string;
  error?: string;
  containerStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

export const TextField = ({ label, error, containerStyle, secureTextEntry, testID, ...inputProps }: Props) => {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden]   = useState(true);

  const isPassword = !!secureTextEntry;

  return (
    <View style={[styles.wrap, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[
        styles.inputWrap,
        focused && styles.inputWrapFocused,
        error && styles.inputWrapError,
      ]}>
        <TextInput
          {...inputProps}
          testID={testID}
          accessibilityLabel={testID}
          accessible={true}
          secureTextEntry={isPassword && hidden}
          placeholderTextColor={colors.slate400}
          onFocus={(e) => { setFocused(true); inputProps.onFocus?.(e); }}
          onBlur={(e)  => { setFocused(false); inputProps.onBlur?.(e); }}
          style={styles.input}
        />
        {isPassword ? (
          <TouchableOpacity
            onPress={() => setHidden(h => !h)}
            hitSlop={8}
            style={styles.eyeBtn}
          >
            <Ionicons
              name={hidden ? 'eye-outline' : 'eye-off-outline'}
              size={18}
              color={colors.slate400}
            />
          </TouchableOpacity>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { marginBottom: 14 },
  label: {
    fontSize     : 12,
    fontWeight   : '600',
    color        : colors.slate600,
    marginBottom : 6,
    marginLeft   : 2,
  },
  inputWrap: {
    flexDirection   : 'row',
    alignItems      : 'center',
    backgroundColor : colors.white,
    borderWidth     : 1.5,
    borderColor     : colors.slate200,
    borderRadius    : radius.md,
    paddingHorizontal: 14,
  },
  inputWrapFocused: {
    borderColor    : colors.primary,
    backgroundColor: colors.primarySoft,
  },
  inputWrapError: {
    borderColor: colors.danger,
  },
  input: {
    flex            : 1,
    paddingVertical : 12,
    fontSize        : 15,
    color           : colors.slate800,
  },
  eyeBtn: {
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  errorText: {
    fontSize: 11, color: colors.danger, marginTop: 4, marginLeft: 4,
  },
});
