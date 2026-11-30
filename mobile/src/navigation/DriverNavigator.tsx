import React, { useMemo, useState } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import PortalHeader from '../components/PortalHeader';
import PortalShell, { PortalMenuSection } from '../components/PortalShell';
import DriverDeliveriesScreen from '../screens/delivery/DriverDeliveriesScreen';
import NotificationsScreen from '../screens/shared/NotificationsScreen';
import { useAuthStore } from '../store/authStore';
import { colors } from '../theme/tokens';
import { navigateRoot } from './navigationRef';

const Stack = createNativeStackNavigator();

export default function DriverNavigator() {
  const unreadCount = useAuthStore((s) => s.unreadCount);
  const [activeKey, setActiveKey] = useState('DriverActive');

  const sections: PortalMenuSection[] = useMemo(
    () => [
      {
        title: 'DELIVERIES',
        items: [
          { key: 'DriverActive', label: 'Active Deliveries', icon: '🚚' },
          { key: 'DriverDisputed', label: 'Discrepancies', icon: '⚠️' },
          { key: 'DriverCompleted', label: 'Completed', icon: '✅' },
        ],
      },
      {
        title: 'SYSTEM',
        items: [
          {
            key: 'NotificationsTab',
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
    if (key === 'NotificationsTab') {
      navigateRoot('NotificationsTab');
    } else if (key === 'DriverDisputed') {
      navigateRoot('DriverDeliveriesTab', { filter: 'DISPUTED' });
    } else if (key === 'DriverCompleted') {
      navigateRoot('DriverDeliveriesTab', { filter: 'COMPLETED' });
    } else {
      navigateRoot('DriverDeliveriesTab', { filter: 'ACTIVE' });
    }
  }

  return (
    <PortalShell
      portalLabel="Delivery Driver Portal"
      accentColor={colors.cyan}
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
            if (current.name === 'NotificationsTab') {
              setActiveKey('NotificationsTab');
            } else {
              const filter = (current.params as { filter?: string } | undefined)?.filter;
              if (filter === 'DISPUTED') setActiveKey('DriverDisputed');
              else if (filter === 'COMPLETED') setActiveKey('DriverCompleted');
              else setActiveKey('DriverActive');
            }
          },
        }}
        screenOptions={({ route }) => ({
          header: () => (
            <PortalHeader
              title={
                route.name === 'NotificationsTab'
                  ? '🔔 Notifications'
                  : 'Delivery Management'
              }
              badgeLabel="PRO"
              badgeColor={colors.brand}
              showBackButton={route.name === 'NotificationsTab'}
            />
          ),
          animation: 'fade',
        })}
      >
        <Stack.Screen name="DriverDeliveriesTab" component={DriverDeliveriesScreen} />
        <Stack.Screen name="NotificationsTab" component={NotificationsScreen} />
      </Stack.Navigator>
    </PortalShell>
  );
}
