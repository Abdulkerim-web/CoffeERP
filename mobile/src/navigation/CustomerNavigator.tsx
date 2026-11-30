import React, { useMemo, useState } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import PortalHeader from '../components/PortalHeader';
import PortalShell, { PortalMenuSection } from '../components/PortalShell';
import CustomerCatalogScreen from '../screens/customer/CustomerCatalogScreen';
import CustomerDashboardScreen from '../screens/customer/CustomerDashboardScreen';
import CustomerInvoicesScreen from '../screens/customer/CustomerInvoicesScreen';
import CustomerOrderDetailScreen from '../screens/customer/CustomerOrderDetailScreen';
import CustomerOrdersScreen from '../screens/customer/CustomerOrdersScreen';
import CustomerPlaceOrderScreen from '../screens/customer/CustomerPlaceOrderScreen';
import CustomerProfileScreen from '../screens/customer/CustomerProfileScreen';
import NotificationsScreen from '../screens/shared/NotificationsScreen';
import { useAuthStore } from '../store/authStore';
import { colors } from '../theme/tokens';
import { navigateRoot } from './navigationRef';

const Stack = createNativeStackNavigator();

const ROUTE_TITLES: Record<string, string> = {
  DashboardTab: '🏠 Customer Dashboard',
  CatalogTab: '☕ Coffee Catalog',
  OrdersTab: '📦 My Orders',
  PlaceOrder: '🛒 Place New Order',
  OrderDetail: '📦 Order Details',
  InvoicesTab: '🧾 Invoices',
  NotificationsTab: '🔔 Notifications',
  ProfileTab: '👤 My Profile',
};

const SUB_ROUTES = new Set(['PlaceOrder', 'OrderDetail']);

export default function CustomerNavigator() {
  const unreadCount = useAuthStore((s) => s.unreadCount);
  const [activeRoute, setActiveRoute] = useState<string>('DashboardTab');

  const sections: PortalMenuSection[] = useMemo(
    () => [
      {
        title: 'CUSTOMER PORTAL',
        items: [
          { key: 'DashboardTab', label: 'Dashboard', icon: '🏠' },
          { key: 'CatalogTab', label: 'Coffee Catalog', icon: '☕' },
          { key: 'OrdersTab', label: 'My Orders', icon: '📦' },
          { key: 'PlaceOrder', label: 'Place New Order', icon: '🛒' },
          { key: 'InvoicesTab', label: 'Invoices', icon: '🧾' },
          {
            key: 'NotificationsTab',
            label: 'Notifications',
            icon: '🔔',
            badgeCount: unreadCount,
          },
          { key: 'ProfileTab', label: 'My Profile', icon: '👤' },
        ],
      },
    ],
    [unreadCount],
  );

  return (
    <PortalShell
      portalLabel="Customer Ordering Portal"
      accentColor={colors.portalAccent}
      sections={sections}
      activeKey={activeRoute === 'OrderDetail' ? 'OrdersTab' : activeRoute}
      onSelectItem={(key) => {
        setActiveRoute(key);
        navigateRoot(key);
      }}
    >
      <Stack.Navigator
        screenListeners={{
          state: (e) => {
            const state = e.data.state;
            const current = state?.routes?.[state.index]?.name;
            if (current) setActiveRoute(current);
          },
        }}
        screenOptions={({ route }) => ({
          header: () => (
            <PortalHeader
              title={ROUTE_TITLES[route.name] || 'Customer Ordering Portal'}
              badgeLabel="BUYER"
              badgeColor={colors.portalAccentDeep}
              showCustomerBanner
              showBackButton={SUB_ROUTES.has(route.name)}
            />
          ),
          animation: 'fade',
        })}
      >
        <Stack.Screen name="DashboardTab" component={CustomerDashboardScreen} />
        <Stack.Screen name="CatalogTab" component={CustomerCatalogScreen} />
        <Stack.Screen name="OrdersTab" component={CustomerOrdersScreen} />
        <Stack.Screen name="PlaceOrder" component={CustomerPlaceOrderScreen} />
        <Stack.Screen name="OrderDetail" component={CustomerOrderDetailScreen} />
        <Stack.Screen name="InvoicesTab" component={CustomerInvoicesScreen} />
        <Stack.Screen name="NotificationsTab" component={NotificationsScreen} />
        <Stack.Screen name="ProfileTab" component={CustomerProfileScreen} />
      </Stack.Navigator>
    </PortalShell>
  );
}
