import React, { useMemo, useState } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import PortalHeader from '../components/PortalHeader';
import PortalShell, { PortalMenuSection } from '../components/PortalShell';
import NotificationsScreen from '../screens/shared/NotificationsScreen';
import SupplierPortalScreen from '../screens/supplier/SupplierPortalScreen';
import { useAuthStore } from '../store/authStore';
import { colors } from '../theme/tokens';
import { navigateRoot } from './navigationRef';

const Stack = createNativeStackNavigator();

export default function SupplierNavigator() {
  const unreadCount = useAuthStore((s) => s.unreadCount);
  const [activeKey, setActiveKey] = useState('SupplierRequests');

  const sections: PortalMenuSection[] = useMemo(
    () => [
      {
        title: 'SUPPLIER PORTAL',
        items: [
          { key: 'SupplierRequests', label: 'Purchasing Requests', icon: '📥' },
          { key: 'SupplierPayments', label: 'Payments & Confirmations', icon: '💳' },
        ],
      },
      {
        title: 'SYSTEM',
        items: [
          {
            key: 'Notifications',
            label: 'Notifications',
            icon: '🔔',
            badgeCount: unreadCount,
          },
        ],
      },
    ],
    [unreadCount],
  );

  function handleSelectItem(key: string) {
    setActiveKey(key);
    if (key === 'Notifications') {
      navigateRoot('Notifications');
    } else if (key === 'SupplierPayments') {
      navigateRoot('SupplierPortal', { tab: 'payments' });
    } else {
      navigateRoot('SupplierPortal', { tab: 'requests' });
    }
  }

  return (
    <PortalShell
      portalLabel="Supplier Portal"
      accentColor={colors.purple}
      sections={sections}
      activeKey={activeKey}
      onSelectItem={handleSelectItem}
    >
      <Stack.Navigator
        screenListeners={{
          state: (e) => {
            const state = e.data.state;
            const current = state?.routes?.[state.index];
            if (!current) return;
            if (current.name === 'Notifications') {
              setActiveKey('Notifications');
            } else {
              const tab = (current.params as { tab?: string } | undefined)?.tab;
              setActiveKey(tab === 'payments' ? 'SupplierPayments' : 'SupplierRequests');
            }
          },
        }}
        screenOptions={({ navigation, route }) => ({
          header: () => (
            <PortalHeader
              title={
                route.name === 'Notifications'
                  ? '🔔 Notifications'
                  : 'Design Flavor Coffee ERP'
              }
              badgeLabel="PRO"
              badgeColor={colors.brand}
              showBackButton={route.name === 'Notifications'}
              onOpenNotifications={() => navigation.navigate('Notifications')}
            />
          ),
          animation: 'fade',
        })}
      >
        <Stack.Screen name="SupplierPortal" component={SupplierPortalScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
      </Stack.Navigator>
    </PortalShell>
  );
}
