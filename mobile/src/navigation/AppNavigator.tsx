import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Card, PrimaryButton } from '../components/UI';
import CustomerRegisterScreen from '../screens/auth/CustomerRegisterScreen';
import LoginScreen, { AuthStackParamList } from '../screens/auth/LoginScreen';
import RegistrationStatusScreen from '../screens/auth/RegistrationStatusScreen';
import { useAuthStore } from '../store/authStore';
import { colors } from '../theme/tokens';
import CustomerNavigator from './CustomerNavigator';
import DriverNavigator from './DriverNavigator';
import SupplierNavigator from './SupplierNavigator';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();

function UnsupportedRoleScreen() {
  const { user, logout } = useAuthStore();
  return (
    <SafeAreaView style={styles.centerSafe}>
      <Card style={styles.guardCard}>
        <Text style={{ fontSize: 40, textAlign: 'center', marginBottom: 12 }}>☕</Text>
        <Text style={styles.guardTitle}>ERP Web Role Signed In</Text>
        <Text style={styles.guardBody}>
          Signed in as <Text style={{ fontWeight: '800', color: colors.text1 }}>{user?.name}</Text>{' '}
          ({user?.role?.replace(/_/g, ' ')}). This mobile portal app is dedicated to{' '}
          <Text style={{ fontWeight: '700', color: colors.portalAccentSoft }}>Customer</Text>,{' '}
          <Text style={{ fontWeight: '700', color: colors.purpleLight }}>Supplier</Text>, and{' '}
          <Text style={{ fontWeight: '700', color: colors.cyanSoft }}>Delivery Driver</Text> accounts.
        </Text>
        <PrimaryButton
          title="⇤ Sign Out & Switch Portal Account"
          onPress={logout}
          color={colors.brand}
          style={{ marginTop: 16 }}
        />
      </Card>
    </SafeAreaView>
  );
}

export default function AppNavigator() {
  const { user, token, bootstrapping, bootstrap, refreshUnreadCount } = useAuthStore();

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    if (!token || !user?.id) return;
    const iv = setInterval(() => {
      refreshUnreadCount();
    }, 30000);
    return () => clearInterval(iv);
  }, [token, user?.id, refreshUnreadCount]);

  if (bootstrapping) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={colors.portalAccent} />
        <Text style={styles.splashText}>Loading CoffeeERP Portal...</Text>
      </View>
    );
  }

  if (!token || !user) {
    return (
      <AuthStack.Navigator screenOptions={{ headerShown: false }}>
        <AuthStack.Screen name="Login" component={LoginScreen} />
        <AuthStack.Screen name="CustomerRegister" component={CustomerRegisterScreen} />
        <AuthStack.Screen name="RegistrationStatus" component={RegistrationStatusScreen} />
      </AuthStack.Navigator>
    );
  }

  if (user.role === 'CUSTOMER') return <CustomerNavigator />;
  if (user.role === 'SUPPLIER') return <SupplierNavigator />;
  if (user.role === 'DELIVERY_DRIVER') return <DriverNavigator />;

  return <UnsupportedRoleScreen />;
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colors.bgBase,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  splashText: { color: colors.text2, fontSize: 14, fontWeight: '600' },
  centerSafe: {
    flex: 1,
    backgroundColor: colors.bgBase,
    justifyContent: 'center',
    padding: 20,
  },
  guardCard: { maxWidth: 460, width: '100%', alignSelf: 'center' },
  guardTitle: {
    color: colors.text1,
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  guardBody: {
    color: colors.text2,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
});

