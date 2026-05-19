import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../api';
import { colors, radius, shadow } from '../theme';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Card } from '../ui/Card';
import { NotificationBell } from '../ui/NotificationBell';
import AsyncStorage from '@react-native-async-storage/async-storage';

const initials = (name: string) =>
  name.split(' ').slice(0, 2).map(w => w[0] || '').join('').toUpperCase();

const Storage = async () => {
  const keys = await AsyncStorage.getAllKeys();
  const entries = await AsyncStorage.multiGet(keys);
  console.log('===== AsyncStorage =====');
  entries.forEach(([k, v]) => console.log(`${k}: ${v}`));
  console.log('========================');
};

export const ProfileScreen = ({ navigation }: any) => {
  const { user, logout } = useAuth();
  const [companyName, setCompanyName] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.companyId) return;
    api.getCompanyById(user.companyId)
      .then(c => setCompanyName(c.name))
      .catch(() => { /* silent — fall back to ID */ });
  }, [user?.companyId]);

  Storage(); // DEBUG: log AsyncStorage contents on every render
  const handleLogout = () => {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => logout() },
    ]);
  };

  if (!user) return null;

  return (
    <View style={styles.flex}>
      <ScreenHeader title="Profile" right={<NotificationBell />} />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* User card */}
        <View style={styles.userCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials(user.name)}</Text>
          </View>
          <Text style={styles.userName}>{user.name}</Text>
          <Text style={styles.userEmail}>{user.email}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{user.role.replace('_', ' ')}</Text>
          </View>
        </View>

        {/* Quick links */}
        <Text style={styles.section}>Quick access</Text>
        <Card padding={0}>
          <NavRow
            icon="people-outline"
            iconBg={colors.primarySoft}
            iconFg={colors.primary}
            label="Browse clients"
            sub="Addresses & Contact info"
            onPress={() => navigation.navigate('Clients')}
          />
        </Card>

        {/* Account info */}
        <Text style={styles.section}>Account</Text>
        <Card padding={0}>
          <InfoRow icon="person-outline"  label="Full name"  value={user.name} />
          <Divider />
          <InfoRow icon="mail-outline"    label="Email"      value={user.email} />
          <Divider />
          <InfoRow icon="briefcase-outline" label="Role"     value={user.role.replace('_', ' ')} />
          <Divider />
          <InfoRow icon="business-outline" label="Company" value={companyName ?? `#${user.companyId}`} />
        </Card>

        {/* Logout */}
        <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn} activeOpacity={0.85}>
          <Ionicons name="log-out-outline" size={18} color={colors.danger} />
          <Text style={styles.logoutText}>Sign out</Text>
        </TouchableOpacity>

        <Text style={styles.version}>Dawarji - v1.0.0</Text>
      </ScrollView>
    </View>
  );
};

const NavRow = ({ icon, iconBg, iconFg, label, sub, onPress }: any) => (
  <TouchableOpacity onPress={onPress} style={styles.navRow} activeOpacity={0.7}>
    <View style={[styles.navIcon, { backgroundColor: iconBg }]}>
      <Ionicons name={icon} size={16} color={iconFg} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={styles.navLabel}>{label}</Text>
      <Text style={styles.navSub}>{sub}</Text>
    </View>
    <Ionicons name="chevron-forward" size={16} color={colors.slate400} />
  </TouchableOpacity>
);

const InfoRow = ({ icon, label, value }: any) => (
  <View style={styles.infoRow}>
    <View style={styles.infoIcon}>
      <Ionicons name={icon} size={14} color={colors.slate500} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  </View>
);

const Divider = () => <View style={styles.divider} />;

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: 16, paddingBottom: 40 },

  userCard: {
    backgroundColor: colors.white,
    borderRadius   : radius.xl,
    padding        : 22,
    alignItems     : 'center',
    borderWidth    : 1,
    borderColor    : colors.cardBorder,
    ...shadow.card,
  },
  avatar: {
    width: 76, height: 76, borderRadius: 24,
    backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 12,
    ...shadow.brand,
  },
  avatarText: { fontSize: 24, fontWeight: '700', color: '#fff' },
  userName: { fontSize: 18, fontWeight: '700', color: colors.slate800 },
  userEmail: { fontSize: 13, color: colors.slate500, marginTop: 2 },
  roleBadge: {
    marginTop: 10,
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.successSoft,
  },
  roleText: {
    fontSize: 11, fontWeight: '700', color: '#047857',
    letterSpacing: 0.5,
  },

  section: {
    fontSize: 11, fontWeight: '700', color: colors.slate400,
    letterSpacing: 1, marginTop: 22, marginBottom: 8, marginLeft: 4,
    textTransform: 'uppercase',
  },

  navRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 14, paddingVertical: 14,
  },
  navIcon: {
    width: 36, height: 36, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  navLabel: { fontSize: 14, fontWeight: '600', color: colors.slate800 },
  navSub  : { fontSize: 11, color: colors.slate400, marginTop: 2 },

  infoRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 14, paddingVertical: 13,
  },
  infoIcon: {
    width: 30, height: 30, borderRadius: 10,
    backgroundColor: colors.slate100,
    alignItems: 'center', justifyContent: 'center',
  },
  infoLabel: { fontSize: 11, color: colors.slate400, fontWeight: '600' },
  infoValue: { fontSize: 14, color: colors.slate700, marginTop: 1, fontWeight: '600' },

  divider: { height: 1, backgroundColor: colors.slate100, marginLeft: 56 },

  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 14, marginTop: 22,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1, borderColor: '#fecaca',
  },
  logoutText: { fontSize: 14, fontWeight: '700', color: colors.danger },

  version: {
    textAlign: 'center', fontSize: 11, color: colors.slate400, marginTop: 18,
  },
});
