import React, { useState } from 'react';
import {
  View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from '../i18n/LanguageProvider';
import { colors, radius } from '../theme';
import { TextField } from '../ui/TextField';
import { PrimaryButton } from '../ui/PrimaryButton';
import { BrandLogo } from '../ui/BrandLogo';

// Good-enough email shape — matches obvious typos without over-engineering RFC 5322.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const LoginScreen = () => {
  const { login } = useAuth();
  const { show } = useToast();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [emailError, setEmailError]       = useState('');
  const [passwordError, setPasswordError] = useState('');

  const validate = (): boolean => {
    const trimmed = email.trim();
    let emailErr = '';
    let pwdErr   = '';
    if (!trimmed)                      emailErr = t('login.emailRequired');
    else if (!EMAIL_RE.test(trimmed))  emailErr = t('login.emailInvalid');
    if (!password)                     pwdErr   = t('login.passwordRequired');
    setEmailError(emailErr);
    setPasswordError(pwdErr);
    return !emailErr && !pwdErr;
  };

  const onSubmit = async () => {
    if (!validate()) return;
    try {
      setSubmitting(true);
      await login(email.trim(), password);
    } catch (e: any) {
      show(e?.response?.data?.message || t('login.invalidCredentials'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandWrap}>
          <BrandLogo size={64} withShadow />
          <Text style={styles.brand}>Dawarji</Text>
          <Text style={styles.tagline}>{t('login.tagline')}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('login.welcome')}</Text>
          <Text style={styles.cardSubtitle}>{t('login.subtitle')}</Text>

          <TextField
            label={t('login.email')}
            testID="login.emailInput"
            value={email}
            onChangeText={(v) => { setEmail(v); if (emailError) setEmailError(''); }}
            error={emailError || undefined}
            placeholder={t('login.emailPlaceholder')}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            editable={!submitting}
          />
          <TextField
            label={t('login.password')}
            testID="login.passwordInput"
            value={password}
            onChangeText={(v) => { setPassword(v); if (passwordError) setPasswordError(''); }}
            error={passwordError || undefined}
            placeholder="••••••••"
            secureTextEntry
            editable={!submitting}
          />

          <PrimaryButton
            label={t('login.signIn')}
            testID="login.submitButton"
            onPress={onSubmit}
            loading={submitting}
            style={{ marginTop: 4 }}
          />
        </View>

        <Text style={styles.footer}>Dawarji - v1.0.0</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  scroll: {
    flexGrow: 1, justifyContent: 'center',
    paddingHorizontal: 20, paddingVertical: 40,
    paddingBottom: 80,
  },
  brandWrap: { alignItems: 'center', marginBottom: 28, gap: 10 },
  brand: { fontSize: 24, fontWeight: '700', color: colors.slate800, letterSpacing: -0.5 },
  tagline: { fontSize: 13, color: colors.slate400, marginTop: -6, fontWeight: '600' },

  card: {
    backgroundColor: colors.white,
    borderRadius   : radius.xl,
    padding        : 22,
    borderWidth    : 1,
    borderColor    : colors.cardBorder,
    shadowColor    : '#0f172a',
    shadowOffset   : { width: 0, height: 2 },
    shadowOpacity  : 0.06,
    shadowRadius   : 8,
    elevation      : 2,
  },
  cardTitle: { fontSize: 20, fontWeight: '700', color: colors.slate800 },
  cardSubtitle: { fontSize: 13, color: colors.slate400, marginTop: 2, marginBottom: 18 },

  footer: {
    textAlign: 'center', marginTop: 24, fontSize: 11, color: colors.slate400,
  },
});
