import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Card,
  ErrorBanner,
  InputField,
  LoadingCard,
  PrimaryButton,
  SecondaryButton,
} from '../../components/UI';
import api from '../../services/api';
import { getLastRegistration } from '../../services/storage';
import { colors } from '../../theme/tokens';
import { extractApiError, formatDateTime } from '../../utils/formatters';
import { AuthStackParamList } from './LoginScreen';

interface StatusResult {
  referenceNo: string;
  status: 'PENDING' | 'APPROVED' | 'DENIED';
  businessName: string;
  contactName: string;
  submittedAt: string;
  reviewedAt?: string | null;
}

type Props = NativeStackScreenProps<AuthStackParamList, 'RegistrationStatus'>;

export default function RegistrationStatusScreen({ navigation, route }: Props) {
  const [refInput, setRefInput] = useState(route.params?.ref ?? '');
  const [emailInput, setEmailInput] = useState('');
  const [tokenParam, setTokenParam] = useState(route.params?.token ?? '');
  const [result, setResult] = useState<StatusResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const pRef = route.params?.ref;
    const pTok = route.params?.token;
    if (pRef && pTok) {
      fetchStatus(pRef, pTok);
      return;
    }
    getLastRegistration().then((saved) => {
      if (saved) {
        setRefInput(saved.ref);
        setTokenParam(saved.token);
        fetchStatus(saved.ref, saved.token);
      }
    });
  }, [route.params?.ref, route.params?.token]);

  async function fetchStatus(ref: string, token?: string, email?: string) {
    if (!ref.trim()) return;
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = { ref: ref.trim() };
      if (token) params.token = token.trim();
      if (email) params.email = email.trim().toLowerCase();
      const res = await api.get('/customer-registrations/status', { params });
      setResult(res.data?.data ?? res.data);
    } catch (err) {
      setResult(null);
      setError(extractApiError(err, 'Could not find a matching registration application.'));
    } finally {
      setLoading(false);
    }
  }

  function handleLookup() {
    if (!refInput.trim() || (!emailInput.trim() && !tokenParam.trim())) {
      setError('Please enter both your Registration Reference Number and Email Address.');
      return;
    }
    setTokenParam('');
    fetchStatus(refInput, undefined, emailInput);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.topRow}>
          <SecondaryButton title="← Back to Sign In" onPress={() => navigation.navigate('Login')} />
          <SecondaryButton
            title="New Application"
            onPress={() => navigation.navigate('CustomerRegister')}
          />
        </View>

        {loading && <LoadingCard text="Checking your registration status..." />}

        {!loading && result && (
          <Card style={{ marginBottom: 16 }}>
            {result.status === 'PENDING' && (
              <View style={styles.center}>
                <View style={[styles.circleIcon, { backgroundColor: colors.amberDim, borderColor: colors.amberBorder }]}>
                  <Text style={{ fontSize: 28 }}>⏳</Text>
                </View>
                <Text style={[styles.pillText, { color: colors.amberLight }]}>PENDING REVIEW</Text>
                <Text style={styles.statusTitle}>Your application has been submitted!</Text>
                <Text style={styles.statusBody}>
                  Thank you, {result.contactName} ({result.businessName}). The Flavor Coffee management team is currently reviewing your application.
                </Text>
                <View style={styles.refBox}>
                  <Text style={styles.refLabel}>Registration Reference Number</Text>
                  <Text style={styles.refCode}>{result.referenceNo}</Text>
                  <Text style={styles.refDate}>Submitted on {formatDateTime(result.submittedAt)}</Text>
                </View>
                <SecondaryButton
                  title="🔄 Refresh Status"
                  onPress={() => fetchStatus(result.referenceNo, tokenParam || undefined, emailInput || undefined)}
                  borderColor={colors.portalAccentBorder}
                  textColor={colors.portalAccentSoft}
                />
              </View>
            )}

            {result.status === 'APPROVED' && (
              <View style={styles.center}>
                <View style={[styles.circleIcon, { backgroundColor: colors.greenDim, borderColor: colors.greenBorder }]}>
                  <Text style={{ fontSize: 28 }}>🎉</Text>
                </View>
                <Text style={[styles.pillText, { color: colors.greenLight }]}>APPROVED</Text>
                <Text style={styles.statusTitle}>You're officially part of Flavor Coffee!</Text>
                <Text style={styles.statusBody}>
                  Congratulations, {result.businessName}! Your account is approved and activated. Sign in with your registered email and password.
                </Text>
                <Text style={styles.refDate}>Reference: {result.referenceNo}</Text>
                <PrimaryButton
                  title="Go to Customer Login →"
                  onPress={() => navigation.navigate('Login')}
                  color={colors.green}
                  style={{ marginTop: 16, width: '100%' }}
                />
              </View>
            )}

            {result.status === 'DENIED' && (
              <View style={styles.center}>
                <View style={[styles.circleIcon, { backgroundColor: colors.redDim, borderColor: colors.redBorder }]}>
                  <Text style={{ fontSize: 26, color: colors.redLight }}>✖</Text>
                </View>
                <Text style={[styles.pillText, { color: colors.redLight }]}>NOT APPROVED</Text>
                <Text style={styles.statusTitle}>Registration Not Approved</Text>
                <Text style={styles.statusBody}>
                  We are unable to grant Customer Portal access for {result.businessName} (Ref: {result.referenceNo}) at this time. Please contact Flavor Coffee sales &amp; management.
                </Text>
              </View>
            )}
          </Card>
        )}

        {!loading && (!result || error) && (
          <Card>
            <Text style={styles.lookupTitle}>Check Registration Status</Text>
            <Text style={styles.lookupSub}>
              Enter your registration reference number and the email address you used to apply.
            </Text>
            <ErrorBanner message={error} />
            <InputField
              label="Registration Reference Number *"
              value={refInput}
              onChangeText={(v) => setRefInput(v.toUpperCase())}
              placeholder="e.g. REG-2026-0001"
              autoCapitalize="characters"
            />
            <InputField
              label="Registered Email Address *"
              value={emailInput}
              onChangeText={setEmailInput}
              placeholder="orders@yourbusiness.et"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <PrimaryButton
              title="Check Status"
              onPress={handleLookup}
              color={colors.portalAccentDeep}
            />
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgBase },
  scroll: { padding: 16, paddingBottom: 40, maxWidth: 620, width: '100%', alignSelf: 'center' },
  topRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 16, gap: 10 },
  center: { alignItems: 'center' },
  circleIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  pillText: { fontSize: 12, fontWeight: '800', letterSpacing: 1, marginBottom: 8 },
  statusTitle: { color: colors.white, fontSize: 20, fontWeight: '800', textAlign: 'center', marginBottom: 8 },
  statusBody: { color: colors.text2, fontSize: 14, lineHeight: 21, textAlign: 'center', marginBottom: 16 },
  refBox: {
    width: '100%',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.portalAccentBorder,
    backgroundColor: 'rgba(255,255,255,0.03)',
    alignItems: 'center',
    marginBottom: 16,
  },
  refLabel: { fontSize: 11, color: colors.text2, textTransform: 'uppercase', letterSpacing: 0.7 },
  refCode: { fontSize: 20, fontWeight: '800', color: colors.portalAccentSoft, marginTop: 4 },
  refDate: { fontSize: 12, color: colors.text3, marginTop: 4 },
  lookupTitle: { color: colors.white, fontSize: 18, fontWeight: '800', marginBottom: 6 },
  lookupSub: { color: colors.text2, fontSize: 13.5, lineHeight: 19, marginBottom: 14 },
});

