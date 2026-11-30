import React, { useMemo, useState } from 'react';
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
import {
  Card,
  ErrorBanner,
  InputField,
  PrimaryButton,
  SecondaryButton,
  SelectField,
} from '../../components/UI';
import api from '../../services/api';
import { saveLastRegistration } from '../../services/storage';
import { colors } from '../../theme/tokens';
import { extractApiError } from '../../utils/formatters';
import { AuthStackParamList } from './LoginScreen';

const BUSINESS_TYPES = [
  { value: 'CAFE', label: 'Café / Coffee Shop' },
  { value: 'RESTAURANT', label: 'Restaurant' },
  { value: 'HOTEL', label: 'Hotel & Hospitality' },
  { value: 'DISTRIBUTOR', label: 'Distributor / Wholesaler' },
  { value: 'RETAILER', label: 'Retailer' },
  { value: 'OTHER', label: 'Other' },
];

type Props = NativeStackScreenProps<AuthStackParamList, 'CustomerRegister'>;

export default function CustomerRegisterScreen({ navigation }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [hasSalesRep, setHasSalesRep] = useState(false);
  const [repCodeInput, setRepCodeInput] = useState('');
  const [repVerifying, setRepVerifying] = useState(false);
  const [repVerifyError, setRepVerifyError] = useState('');
  const [verifiedRep, setVerifiedRep] = useState<{
    id: string;
    repCode: string;
    fullName: string;
  } | null>(null);
  const [repConfirmed, setRepConfirmed] = useState(false);

  const [form, setForm] = useState({
    businessName: '',
    businessType: 'CAFE',
    tinNumber: '',
    address: '',
    city: 'Addis Ababa',
    contactName: '',
    email: '',
    phone: '',
    alternatePhone: '',
    password: '',
    confirmPassword: '',
    message: '',
  });

  const setField = (k: keyof typeof form, v: string) =>
    setForm((prev) => ({ ...prev, [k]: v }));

  const passwordStrength = useMemo(() => {
    const p = form.password;
    if (!p) return null;
    let score = 0;
    if (p.length >= 8) score++;
    if (/[A-Z]/.test(p) && /[a-z]/.test(p)) score++;
    if (/\d/.test(p)) score++;
    if (/[^A-Za-z0-9]/.test(p)) score++;
    if (score <= 1) return { label: 'Weak', color: '#ef4444', pct: '25%' as const };
    if (score === 2) return { label: 'Fair', color: '#f59e0b', pct: '50%' as const };
    if (score === 3) return { label: 'Good', color: '#3b82f6', pct: '75%' as const };
    return { label: 'Strong', color: '#10b981', pct: '100%' as const };
  }, [form.password]);

  async function handleVerifyRep() {
    const code = repCodeInput.trim().toUpperCase();
    if (!code) {
      setRepVerifyError('Please enter a Sales Representative ID (e.g. SR-001).');
      return;
    }
    setRepVerifying(true);
    setRepVerifyError('');
    setVerifiedRep(null);
    setRepConfirmed(false);
    try {
      const res = await api.get(`/sales-representatives/verify/${encodeURIComponent(code)}`);
      const rep = res.data?.data ?? res.data;
      setVerifiedRep({ id: rep.id, repCode: rep.repCode, fullName: rep.fullName });
    } catch (err) {
      setRepVerifyError(extractApiError(err, 'Sales Representative ID could not be verified.'));
    } finally {
      setRepVerifying(false);
    }
  }

  async function handleSubmit() {
    setError('');
    if (!form.businessName.trim() || !form.address.trim() || !form.city.trim() || !form.contactName.trim()) {
      setError('Please fill in all required business and contact fields.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!form.phone.trim()) {
      setError('Please enter your phone number.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (hasSalesRep && (!verifiedRep || !repConfirmed)) {
      setError('Please verify and confirm your Sales Representative ID, or select "No, I came directly".');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        ...form,
        email: form.email.trim().toLowerCase(),
        tinNumber: form.tinNumber.trim() || undefined,
        alternatePhone: form.alternatePhone.trim() || undefined,
        message: form.message.trim() || undefined,
        salesRepCode: hasSalesRep && verifiedRep && repConfirmed ? verifiedRep.repCode : undefined,
      };
      const res = await api.post('/customer-registrations', payload);
      const data = res.data?.data ?? res.data;
      await saveLastRegistration(data.referenceNo, data.statusToken);
      navigation.replace('RegistrationStatus', {
        ref: data.referenceNo,
        token: data.statusToken,
      });
    } catch (err) {
      setError(extractApiError(err, 'Failed to submit registration. Please try again.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.topRow}>
            <SecondaryButton
              title="← Sign In"
              onPress={() => navigation.goBack()}
            />
            <SecondaryButton
              title="Check Status"
              onPress={() => navigation.navigate('RegistrationStatus')}
            />
          </View>

          <Card>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>PARTNER WITH US</Text>
            </View>
            <Text style={styles.heading}>Register as a Flavor Coffee Customer</Text>
            <Text style={styles.sub}>
              Apply for a commercial buyer account to order green &amp; roasted Ethiopian coffee directly from our ERP portal.
            </Text>

            <ErrorBanner message={error} />

            {/* 1. Business Info */}
            <Text style={styles.sectionTitle}>1. Business Information</Text>
            <InputField
              label="Business / Company Name *"
              value={form.businessName}
              onChangeText={(v) => setField('businessName', v)}
              placeholder="e.g. Tomoca Coffee Bole"
            />
            <SelectField
              label="Business Type *"
              value={form.businessType}
              options={BUSINESS_TYPES}
              onChange={(v) => setField('businessType', v)}
            />
            <InputField
              label="TIN Number (Optional)"
              value={form.tinNumber}
              onChangeText={(v) => setField('tinNumber', v)}
              placeholder="e.g. 0012345678"
            />
            <InputField
              label="City *"
              value={form.city}
              onChangeText={(v) => setField('city', v)}
              placeholder="Addis Ababa"
            />
            <InputField
              label="Business Address *"
              value={form.address}
              onChangeText={(v) => setField('address', v)}
              placeholder="Sub-city, Woreda, Street / Building"
            />

            {/* 2. Contact Info */}
            <Text style={styles.sectionTitle}>2. Contact Information</Text>
            <InputField
              label="Contact Person Full Name *"
              value={form.contactName}
              onChangeText={(v) => setField('contactName', v)}
              placeholder="e.g. Dawit Bekele"
            />
            <InputField
              label="Business Email *"
              value={form.email}
              onChangeText={(v) => setField('email', v)}
              placeholder="orders@yourbusiness.et"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <InputField
              label="Phone Number *"
              value={form.phone}
              onChangeText={(v) => setField('phone', v)}
              placeholder="+251 91 123 4567"
              keyboardType="phone-pad"
            />
            <InputField
              label="Alternate Phone Number (Optional)"
              value={form.alternatePhone}
              onChangeText={(v) => setField('alternatePhone', v)}
              placeholder="+251 91 000 0000"
              keyboardType="phone-pad"
            />

            {/* 3. Account Credentials */}
            <Text style={styles.sectionTitle}>3. Account Credentials</Text>
            <InputField
              label="Password * (min. 8 characters)"
              value={form.password}
              onChangeText={(v) => setField('password', v)}
              placeholder="••••••••"
              secureTextEntry
            />
            {passwordStrength && (
              <View style={{ marginTop: -6, marginBottom: 12 }}>
                <View style={styles.strengthTrack}>
                  <View
                    style={[
                      styles.strengthBar,
                      { width: passwordStrength.pct, backgroundColor: passwordStrength.color },
                    ]}
                  />
                </View>
                <Text style={{ fontSize: 11.5, color: passwordStrength.color, fontWeight: '700', marginTop: 3 }}>
                  Strength: {passwordStrength.label}
                </Text>
              </View>
            )}
            <InputField
              label="Confirm Password *"
              value={form.confirmPassword}
              onChangeText={(v) => setField('confirmPassword', v)}
              placeholder="••••••••"
              secureTextEntry
              error={
                form.confirmPassword && form.password !== form.confirmPassword
                  ? 'Passwords do not match'
                  : undefined
              }
            />

            {/* 4. Sales Rep Attribution */}
            <Text style={styles.sectionTitle}>4. Sales Representative Referral</Text>
            <Text style={{ color: colors.text2, fontSize: 13, marginBottom: 10 }}>
              Were you introduced to Flavor Coffee by a sales representative?
            </Text>
            <View style={{ gap: 8, marginBottom: 12 }}>
              <TouchableOpacity
                onPress={() => {
                  setHasSalesRep(false);
                  setVerifiedRep(null);
                  setRepConfirmed(false);
                  setRepVerifyError('');
                }}
                style={[styles.choiceBtn, !hasSalesRep && styles.choiceBtnActive]}
              >
                <Text style={[styles.choiceText, !hasSalesRep && { color: colors.portalAccentSoft }]}>
                  No, I came directly to Flavor Coffee
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setHasSalesRep(true)}
                style={[styles.choiceBtn, hasSalesRep && styles.choiceBtnActive]}
              >
                <Text style={[styles.choiceText, hasSalesRep && { color: colors.portalAccentSoft }]}>
                  Yes, a sales representative introduced me
                </Text>
              </TouchableOpacity>
            </View>

            {hasSalesRep && (
              <View style={styles.repBox}>
                <InputField
                  label="Sales Representative ID * (e.g. SR-001)"
                  value={repCodeInput}
                  onChangeText={(v) => {
                    setRepCodeInput(v.toUpperCase());
                    setVerifiedRep(null);
                    setRepConfirmed(false);
                    setRepVerifyError('');
                  }}
                  placeholder="SR-001"
                  autoCapitalize="characters"
                />
                <SecondaryButton
                  title={repVerifying ? 'Verifying...' : 'Verify ID'}
                  onPress={handleVerifyRep}
                  disabled={repVerifying || !repCodeInput.trim()}
                  borderColor={colors.portalAccentBorder}
                  textColor={colors.portalAccentSoft}
                />
                {repVerifyError ? (
                  <Text style={{ color: colors.redSoft, fontSize: 12.5, marginTop: 8 }}>
                    {repVerifyError}
                  </Text>
                ) : null}
                {verifiedRep && (
                  <View
                    style={[
                      styles.verifiedRepBox,
                      repConfirmed
                        ? { backgroundColor: colors.greenDim, borderColor: colors.greenBorder }
                        : { backgroundColor: colors.blueDim, borderColor: 'rgba(59,130,246,0.4)' },
                    ]}
                  >
                    <Text style={{ color: colors.greenSoft, fontSize: 12, fontWeight: '700' }}>
                      ✓ Representative found ({verifiedRep.repCode})
                    </Text>
                    <Text style={{ color: colors.white, fontSize: 15, fontWeight: '800', marginTop: 3 }}>
                      Name: {verifiedRep.fullName}
                    </Text>
                    {repConfirmed ? (
                      <Text style={{ color: colors.greenLight, fontSize: 12.5, fontWeight: '700', marginTop: 6 }}>
                        ✓ Confirmed
                      </Text>
                    ) : (
                      <PrimaryButton
                        title="Confirm Representative"
                        onPress={() => setRepConfirmed(true)}
                        color={colors.green}
                        style={{ marginTop: 10 }}
                      />
                    )}
                  </View>
                )}
              </View>
            )}

            {/* 5. Additional Info */}
            <Text style={styles.sectionTitle}>5. Additional Information</Text>
            <InputField
              label="Message / Order Volume Notes (Optional)"
              value={form.message}
              onChangeText={(v) => setField('message', v)}
              placeholder="Tell us about expected monthly coffee volume, preferred origins, or delivery requirements..."
              multiline
            />

            <Text style={{ fontSize: 12, color: colors.text3, marginBottom: 12 }}>
              Your account will be activated once approved by Flavor Coffee management.
            </Text>
            <PrimaryButton
              title={loading ? 'Submitting Application...' : 'Submit Registration Application →'}
              onPress={handleSubmit}
              loading={loading}
              color={colors.portalAccentDeep}
            />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bgBase },
  scroll: { padding: 16, paddingBottom: 40, maxWidth: 680, width: '100%', alignSelf: 'center' },
  topRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 14, gap: 10 },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: colors.portalAccentDim,
    marginBottom: 8,
  },
  badgeText: { color: colors.portalAccentSoft, fontSize: 11, fontWeight: '800', letterSpacing: 0.7 },
  heading: { color: colors.white, fontSize: 21, fontWeight: '800' },
  sub: { color: colors.text2, fontSize: 13.5, lineHeight: 20, marginTop: 6, marginBottom: 16 },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.portalAccentSoft,
    marginTop: 14,
    marginBottom: 10,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  strengthTrack: {
    height: 4,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  strengthBar: { height: '100%' },
  choiceBtn: {
    padding: 12,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.border2,
    backgroundColor: colors.bgCard2,
  },
  choiceBtnActive: {
    borderColor: colors.portalAccent,
    backgroundColor: colors.portalAccentDim,
  },
  choiceText: { color: colors.text2, fontSize: 13.5, fontWeight: '600' },
  repBox: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: colors.bgCard2,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
  },
  verifiedRepBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
});

