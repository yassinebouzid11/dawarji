import React from 'react';
import { TouchableOpacity, View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useRealtime } from '../contexts/RealtimeContext';
import { colors } from '../theme';

export const NotificationBell = () => {
  const nav = useNavigation<any>();
  const { unreadCount } = useRealtime();

  return (
    <TouchableOpacity
      style={styles.btn}
      hitSlop={10}
      onPress={() => nav.navigate('Notifications')}
      activeOpacity={0.7}
    >
      <Ionicons name="notifications-outline" size={22} color={colors.slate700} />
      {unreadCount > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  btn: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: colors.white,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.slate200,
  },
  badge: {
    position: 'absolute', top: -4, right: -4,
    minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9,
    backgroundColor: '#ef4444',
    alignItems: 'center', justifyContent: 'center',
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
});
