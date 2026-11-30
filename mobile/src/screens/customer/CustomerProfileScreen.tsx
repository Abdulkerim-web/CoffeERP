import React, { useCallback, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  Card,
  ErrorBanner,
  InputField,
  LoadingCard,
  PrimaryButton,
  ResponsiveGrid,
  ScreenContainer,
  SecondaryButton,
  SubPanel,
} from '../../components/UI';
import { useResponsive } from '../../hooks/useResponsive';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { colors } from '../../theme/tokens';
import { CustomerProfile } from '../../types';
import { extractApiError, formatDateTime, formatETB } from '../../utils/formatters';

function ProfileField({ label, value }: { label: string; value: string }) {
  return (
    <SubPanel style={{ flexGrow: 1 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldVal}>{value || '—'}</Text>
    </SubPanel>
  );
}

export default function CustomerProfileScreen() {
  const { logout } = useAuthStore();
  const { metaColumns, cardColumns, isCompact } = useResponsive();
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwLoading, setPwLoading] = useState(false);

  const loadProfile = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await api.get('/portal/profile');
      setProfile(res.data?.data ?? res.data);
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProfile(false);
    }, [loadProfile]),
  );

  async function handleChangePassword() {
    setPwError('');
    setPwSuccess('');
    if (!currentPassword) {
      setPwError('Current password is required.');
      return;
    }
    if (newPassword.length < 8) {
      setPwError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New passwords do not match.');
      return;
    }
    setPwLoading(true);
    try {
      await api.patch('/portal/profile/password', { currentPassword, newPassword });
      setPwSuccess('Password changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPwError(extractApiError(err, 'Failed to change password.'));
    } finally {
      setPwLoading(false);
    }
  }

  return (
    <ScreenContainer keyboardAware refreshing={refreshing} onRefresh={() => loadProfile(true)}>
      <View style={styles.header}>
        <Text style={[styles.title, isCompact && { fontSize: 19.5 }]}>👤 My Profile</Text>
        <Text style={styles.sub}>
          Manage your portal account details, delivery branches, and security credentials.
        </Text>
      </View>

      {loading ? (
        <LoadingCard text="Loading profile..." />
      ) : !profile ? (
        <ErrorBanner message="Failed to load profile." />
      ) : (
        <>
          <Card>
            <Text style={styles.cardTitle}>Account Information</Text>
            <ResponsiveGrid columns={metaColumns} gap={10}>
              <ProfileField label="Full Name" value={profile.name} />
              <ProfileField label="Email" value={profile.email} />
              <ProfileField label="Role" value={profile.role} />
              <ProfileField label="Status" value={profile.status} />
              <ProfileField
                label="Last Login"
                value={profile.lastLoginAt ? formatDateTime(profile.lastLoginAt) : '—'}
              />
            </ResponsiveGrid>
          </Card>

          {profile.portal_customer && (
            <Card>
              <Text style={styles.cardTitle}>Business Account</Text>
              <ResponsiveGrid columns={metaColumns} gap={10}>
                <ProfileField label="Business Name" value={profile.portal_customer.name} />
                <ProfileField
                  label="Business Type"
                  value={profile.portal_customer.businessType ?? '—'}
                />
                <ProfileField label="Customer ID" value={profile.portal_customer.customerId} />
                <ProfileField label="City" value={profile.portal_customer.city ?? '—'} />
                <ProfileField
                  label="Payment Terms"
                  value={`NET ${profile.portal_customer.paymentTermsDays} days`}
                />
                <ProfileField
                  label="Credit Status"
                  value={profile.portal_customer.creditStatus}
                />
                <ProfileField
                  label="Credit Limit"
                  value={formatETB(profile.portal_customer.creditLimit ?? 0)}
                />
              </ResponsiveGrid>

              {(profile.portal_customer.customer_branches?.length ?? 0) > 0 && (
                <View style={{ marginTop: 16, gap: 8 }}>
                  <Text style={styles.subTitle}>Delivery Branches</Text>
                  <ResponsiveGrid columns={cardColumns} gap={8}>
                    {profile.portal_customer.customer_branches!.map((b) => (
                      <SubPanel key={b.id} style={{ flexGrow: 1 }}>
                        <Text style={{ color: colors.text1, fontWeight: '700', fontSize: 14 }}>
                          {b.branchName}
                          {b.isMain ? ' (Main)' : ''}
                        </Text>
                        <Text style={{ color: colors.text2, fontSize: 13, marginTop: 3 }}>
                          {b.address}
                        </Text>
                        {b.contactPerson ? (
                          <Text style={{ color: colors.text2, fontSize: 12, marginTop: 2 }}>
                            Contact: {b.contactPerson}
                          </Text>
                        ) : null}
                      </SubPanel>
                    ))}
                  </ResponsiveGrid>
                </View>
              )}
            </Card>
          )}

          <Card>
            <Text style={styles.cardTitle}>Change Password</Text>
            <InputField
              label="Current Password"
              value={currentPassword}
              onChangeText={setCurrentPassword}
              secureTextEntry
              placeholder="••••••••"
            />
            <InputField
              label="New Password (min 8 chars)"
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              placeholder="••••••••"
            />
            <InputField
              label="Confirm New Password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              placeholder="••••••••"
            />
            <ErrorBanner message={pwError} />
            <ErrorBanner message={pwSuccess} isSuccess />
            <PrimaryButton
              title={pwLoading ? 'Updating...' : 'Update Password'}
              onPress={handleChangePassword}
              loading={pwLoading}
            />
          </Card>
        </>
      )}

      <SecondaryButton
        title="⇤ Sign Out"
        onPress={logout}
        borderColor={colors.redBorder}
        textColor={colors.redSoft}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bgBase },
  content: { padding: 16, paddingBottom: 36, gap: 14 },
  header: { gap: 4 },
  title: { color: colors.text1, fontSize: 22, fontWeight: '800' },
  sub: { color: colors.text2, fontSize: 13.5, lineHeight: 19 },
  cardTitle: { color: colors.text1, fontSize: 16, fontWeight: '800', marginBottom: 12 },
  subTitle: { color: colors.text2, fontSize: 13, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  fieldLabel: { color: colors.text2, fontSize: 11.5, marginBottom: 3 },
  fieldVal: { color: colors.text1, fontSize: 13.5, fontWeight: '700' },
});

