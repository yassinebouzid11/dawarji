import React, { useEffect, useRef } from 'react';
import { Animated, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useToast, ToastItem } from '../contexts/ToastContext';
import { colors, radius, shadow } from '../theme';

const styleByType = {
  success : { bg: '#ecfdf5', border: '#a7f3d0', icon: 'checkmark-circle' as const, color: '#047857' },
  error   : { bg: '#fef2f2', border: '#fecaca', icon: 'alert-circle'    as const, color: '#b91c1c' },
  warning : { bg: '#fffbeb', border: '#fde68a', icon: 'warning'         as const, color: '#b45309' },
  info    : { bg: '#eff6ff', border: '#bfdbfe', icon: 'information-circle' as const, color: '#1d4ed8' },
};

const ToastRow = ({ t }: { t: ToastItem }) => {
  const { dismiss } = useToast();
  const translateY = useRef(new Animated.Value(-20)).current;
  const opacity    = useRef(new Animated.Value(0)).current;
  const cfg = styleByType[t.type];

  useEffect(() => {
    Animated.parallel([
      Animated.timing(translateY, { toValue: 0, duration: 220, useNativeDriver: true }),
      Animated.timing(opacity,    { toValue: 1, duration: 220, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <Animated.View style={[
      styles.toast,
      { backgroundColor: cfg.bg, borderColor: cfg.border, transform: [{ translateY }], opacity },
    ]}>
      <Ionicons name={cfg.icon} size={20} color={cfg.color} />
      <Text style={[styles.message, { color: cfg.color }]} numberOfLines={2}>{t.message}</Text>
      <TouchableOpacity onPress={() => dismiss(t.id)} hitSlop={10}>
        <Ionicons name="close" size={16} color={cfg.color} />
      </TouchableOpacity>
    </Animated.View>
  );
};

export const ToastHost = () => {
  const { toasts } = useToast();
  if (!toasts.length) return null;
  return (
    <View style={styles.host} pointerEvents="box-none">
      {toasts.map(t => <ToastRow key={t.id} t={t} />)}
    </View>
  );
};

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    top: 50, left: 12, right: 12,
    zIndex: 9999,
    gap: 8,
  },
  toast: {
    flexDirection : 'row',
    alignItems    : 'center',
    gap           : 10,
    padding       : 12,
    borderRadius  : radius.md,
    borderWidth   : 1,
    ...shadow.card,
  },
  message: {
    flex      : 1,
    fontSize  : 13,
    fontWeight: '600',
  },
});
