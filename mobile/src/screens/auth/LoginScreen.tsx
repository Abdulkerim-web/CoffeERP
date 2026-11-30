import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import ServerConfigModal from '../../components/ServerConfigModal';
import {
  Card,
  ErrorBanner,
  InputField,
  PrimaryButton,
} from '../../components/UI';
import { useResponsive } from '../../hooks/useResponsive';
import { getActiveServerOrigin } from '../../services/api';
import { PORTAL_DEMO_ACCOUNTS, useAuthStore } from '../../store/authStore';
import { colors } from '../../theme/tokens';
import { extractApiError } from '../../utils/formatters';

export type AuthStackParamList = {
  Login: undefined;
  CustomerRegister: undefined;
  RegistrationStatus: { ref?: string; token?: string } | undefined;
};

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: Props) {
  const { login, loading } = useAuthStore();
  const { horizontalPadding, isTablet } = useResponsive();
  const [identifier, setIdentifier] = useState(PORTAL_DEMO_ACCOUNTS[0].email);
  const [password, setPassword] = useState(PORTAL_DEMO_ACCOUNTS[0].pass);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [activeServer, setActiveServer] = useState(getActiveServerOrigin());

  useEffect(() => {
    setActiveServer(getActiveServerOrigin());
  }, []);

  async function handleSignIn(customEmail?: string, customPass?: string) {
    setError('');
    const id = (customEmail ?? identifier).trim();
    const pw = customPass ?? password;
    if (!id || !pw) {
      setError('Please enter your username/email and password.');
      return;
    }
    try {
      await login(id, pw);
    } catch (err) {
      setError(extractApiError(err, 'Login failed. Check credentials.'));
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingHorizontal: horizontalPadding, alignItems: 'center' },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ width: '100%', maxWidth: isTablet ? 520 : 480 }}>
          {/* Brand Header */}
          <View style={styles.brandHeader}>
            <View style={styles.brandRow}>
              <View style={styles.brandIcon}>
                <Text style={{ fontSize: 22 }}>☕</Text>
              </View>
              <View style={styles.brandTextRow}>
                <Text style={styles.brandName}>CoffeeERP</Text>
                <View style={styles.proPill}>
                  <Text style={styles.proText}>PRO</Text>
                </View>
              </View>
            </View>
            <Text style={styles.taglineTitle}>Manage Every Bean, From Farm to Cup.</Text>
            <Text style={styles.taglineSub}>
              Complete enterprise platform for coffee roasting operations — green coffee procurement, quality grading, roasting, packaging, sales, and delivery.
            </Text>
          </View>

          {/* Login Box */}
          <Card style={styles.loginCard}>
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.subtitle}>Sign in to your ERP account to continue</Text>

            <InputField
              label="Username or Email"
              value={identifier}
              onChangeText={setIdentifier}
              placeholder="username or you@coffeeerp.com"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
            />

            <InputField
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              rightElement={
                <TouchableOpacity onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                  <Text style={{ color: colors.text2, fontSize: 12, fontWeight: '700' }}>
                    {showPassword ? 'HIDE' : 'SHOW'}
                  </Text>
                </TouchableOpacity>
              }
            />

            <ErrorBanner message={error} />

            <PrimaryButton
              title={loading ? 'Signing in...' : '→  Sign In'}
              onPress={() => handleSignIn()}
              loading={loading}
              color={colors.brand}
            />

            {/* New Coffee Buyer Registration Box — matching LoginPage.tsx */}
            <View style={styles.registerBox}>
              <View style={{ flex: 1 }}>
                <Text style={styles.registerTitle}>New Coffee Buyer?</Text>
                <Text style={styles.registerSub}>Apply for a commercial customer account</Text>
              </View>
              <View style={styles.registerActions}>
                <TouchableOpacity onPress={() => navigation.navigate('RegistrationStatus')}>
                  <Text style={styles.statusLink}>Status</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => navigation.navigate('CustomerRegister')}
                  style={styles.registerBtn}
                >
                  <Text style={styles.registerBtnText}>Register as a Customer</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Demo Accounts — matching LoginPage.tsx */}
            <View style={styles.demosBox}>
              <Text style={styles.demosTitle}>DEMO ACCOUNTS — TAP TO FILL</Text>
              {PORTAL_DEMO_ACCOUNTS.map((acc) => {
                const selected = identifier.toLowerCase() === acc.email.toLowerCase();
                return (
                  <View
                    key={acc.email}
                    style={[
                      styles.demoRow,
                      selected && {
                        borderColor: acc.accent,
                        backgroundColor: 'rgba(139, 92, 246, 0.12)',
                      },
                    ]}
                  >
                    <TouchableOpacity
                      style={styles.demoInfoBtn}
                      onPress={() => {
                        setError('');
                        setIdentifier(acc.email);
                        setPassword(acc.pass);
                      }}
                    >
                      <Text style={{ fontSize: 18 }}>{acc.icon}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.demoRole, { color: acc.accent }]}>{acc.label}</Text>
                        <Text style={styles.demoEmail}>{acc.email}</Text>
                        <Text style={styles.demoSub}>{acc.subtitle}</Text>
                      </View>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        setIdentifier(acc.email);
                        setPassword(acc.pass);
                        handleSignIn(acc.email, acc.pass);
                      }}
                      disabled={loading}
                      style={[styles.quickLoginBtn, { borderColor: acc.accent }]}
                    >
                      <Text style={[styles.quickLoginText, { color: acc.accent }]}>Sign In →</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          </Card>

          {/* Server URL indicator */}
          <TouchableOpacity
            onPress={() => {
              setActiveServer(getActiveServerOrigin());
              setServerModalOpen(true);
            }}
            style={styles.serverPill}
          >
            <Text style={styles.serverText}>⚙️ API Server: {activeServer}</Text>
          </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <ServerConfigModal
        visible={serverModalOpen}
        onClose={() => setServerModalOpen(false)}
        onServerUpdated={(origin) => setActiveServer(origin)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgBase },
  scroll: {
    padding: 18,
    paddingBottom: 36,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  brandHeader: {
    marginBottom: 18,
    marginTop: 6,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  brandIcon: {
    width: 42,
    height: 42,
    borderRadius: 11,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTextRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandName: { color: colors.text1, fontSize: 21, fontWeight: '800', letterSpacing: -0.3 },
  proPill: {
    backgroundColor: colors.portalAccentDeep,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
  },
  proText: { color: colors.white, fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  taglineTitle: { color: colors.text1, fontSize: 22, fontWeight: '800', lineHeight: 28 },
  taglineSub: { color: colors.text2, fontSize: 13, lineHeight: 19, marginTop: 6 },
  loginCard: { padding: 18 },
  title: { color: colors.text1, fontSize: 20, fontWeight: '800' },
  subtitle: { color: colors.text2, fontSize: 13, marginTop: 3, marginBottom: 16 },
  registerBox: {
    marginTop: 16,
    padding: 12,
    borderRadius: 10,
    backgroundColor: 'rgba(200, 127, 61, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(200, 127, 61, 0.3)',
    gap: 10,
  },
  registerTitle: { fontSize: 13.5, fontWeight: '700', color: colors.text1 },
  registerSub: { fontSize: 12, color: colors.text2, marginTop: 2 },
  registerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  statusLink: {
    fontSize: 13,
    color: colors.portalAccent,
    textDecorationLine: 'underline',
    fontWeight: '700',
  },
  registerBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: colors.portalAccentDeep,
  },
  registerBtnText: { color: colors.white, fontSize: 12.5, fontWeight: '700' },
  demosBox: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 8,
  },
  demosTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text3,
    letterSpacing: 0.7,
    marginBottom: 4,
  },
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(139,92,246,0.28)',
    backgroundColor: 'rgba(139,92,246,0.06)',
    gap: 8,
  },
  demoInfoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  demoRole: { fontSize: 13, fontWeight: '800' },
  demoEmail: { fontSize: 12, color: colors.text1, marginTop: 1 },
  demoSub: { fontSize: 11, color: colors.text2 },
  quickLoginBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  quickLoginText: { fontSize: 12, fontWeight: '800' },
  serverPill: {
    alignSelf: 'center',
    marginTop: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgSurface,
  },
  serverText: { color: colors.text2, fontSize: 11.5 },
});

