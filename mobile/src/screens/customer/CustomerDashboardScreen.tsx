import React, { useCallback, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingCard,
  PrimaryButton,
  ResponsiveGrid,
  ScreenContainer,
  SecondaryButton,
  StatCard,
  StatusPill,
  SubPanel,
} from '../../components/UI';
import { useResponsive } from '../../hooks/useResponsive';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { colors } from '../../theme/tokens';
import { PortalInvoice, PortalNotification } from '../../types';
import { formatDate, formatDateTime, formatETB } from '../../utils/formatters';
import { getNotificationTarget } from '../../utils/notificationNav';

export default function CustomerDashboardScreen() {
  const navigation = useNavigation<any>();
  const { kpiColumns, cardColumns, isCompact } = useResponsive();
  const { user, unreadCount, setUnreadCount, refreshUnreadCount } = useAuthStore();
  const [orders, setOrders] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<PortalInvoice[]>([]);
  const [notifications, setNotifications] = useState<PortalNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const [o, i, n, nc] = await Promise.all([
        api.get('/portal/orders'),
        api.get('/portal/invoices'),
        api.get('/notifications', { params: { limit: 4 } }).catch(() => ({ data: { data: [] } })),
        api.get('/notifications/count').catch(() => ({ data: { data: { count: 0 } } })),
      ]);
      const ordersData = o.data?.data ?? o.data;
      const invoicesData = i.data?.data ?? i.data;
      const notifData = Array.isArray(n.data?.data)
        ? n.data.data
        : n.data?.data?.data ?? [];
      setOrders(Array.isArray(ordersData) ? ordersData : []);
      setInvoices(Array.isArray(invoicesData) ? invoicesData : []);
      setNotifications(Array.isArray(notifData) ? notifData : []);
      setUnreadCount(Number(nc.data?.data?.count ?? 0));
    } catch {
      setError('Unable to load your dashboard right now. Pull down to refresh.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [setUnreadCount]);

  useFocusEffect(
    useCallback(() => {
      loadData(false);
    }, [loadData]),
  );

  const activeOrdersCount = orders.filter((o) =>
    [
      'DRAFT',
      'PENDING_APPROVAL',
      'APPROVED',
      'CONFIRMED',
      'IN_PRODUCTION',
      'PACKED',
      'OUT_FOR_DELIVERY',
    ].includes(o.status),
  ).length;

  const totalInvoiced = invoices.reduce((s, inv) => s + Number(inv.totalAmount ?? 0), 0);
  const unpaid = invoices.reduce((s, inv) => s + Number(inv.balance ?? 0), 0);

  async function openNotification(n: PortalNotification) {
    if (!n.isRead) {
      try {
        await api.put(`/notifications/${n.id}/read`);
        setNotifications((prev) => prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item)));
        refreshUnreadCount();
      } catch {}
    }
    const target = getNotificationTarget(n, user?.role);
    if (target?.screen === 'OrderDetail') {
      navigation.navigate('OrderDetail', target.params);
    } else if (target?.screen === 'Invoices') {
      navigation.navigate('InvoicesTab');
    } else if (target?.screen === 'Orders') {
      navigation.navigate('OrdersTab');
    } else {
      navigation.navigate('NotificationsTab');
    }
  }

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={() => loadData(true)}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.greeting, isCompact && { fontSize: 19.5 }]}>
          Welcome back, {user?.name?.split(' ')[0] || 'Customer'} 👋
        </Text>
        <Text style={styles.sub}>
          Flavor Coffee Customer Ordering Portal — track orders, notifications, deliveries &amp; invoices.
        </Text>
        <View style={styles.headerActions}>
          <SecondaryButton
            title={`🔔 Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`}
            onPress={() => navigation.navigate('NotificationsTab')}
            style={{ flex: 1, minWidth: 145 }}
          />
          <PrimaryButton
            title="+ Place Order"
            onPress={() => navigation.navigate('PlaceOrder')}
            style={{ flex: 1, minWidth: 145 }}
          />
        </View>
      </View>

      <ErrorBanner message={error} />

      {loading ? (
        <LoadingCard text="Loading dashboard..." />
      ) : (
        <>
          {/* 4 KPI Cards */}
          <ResponsiveGrid columns={kpiColumns} gap={10}>
            <StatCard label="Total Orders" value={orders.length} color="#d4955a" emoji="📦" />
            <StatCard label="Active / In Progress" value={activeOrdersCount} color="#fbbf24" emoji="⏳" />
            <StatCard label="Total Invoiced" value={formatETB(totalInvoiced)} color="#60a5fa" emoji="🧾" />
            <StatCard
              label="Unpaid Balance"
              value={formatETB(unpaid)}
              color={unpaid > 0 ? '#f87171' : '#34d399'}
              emoji="💰"
            />
          </ResponsiveGrid>

          <ResponsiveGrid columns={cardColumns} gap={12}>
            {/* Recent Updates (Notifications) */}
            <Card style={[styles.sectionCard, { flexGrow: 1 }]}>
              <View style={styles.cardHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
                  <Text style={styles.cardTitle}>🔔 Recent Updates</Text>
                  {unreadCount > 0 && (
                    <View style={styles.unreadPill}>
                      <Text style={styles.unreadPillText}>{unreadCount} unread</Text>
                    </View>
                  )}
                </View>
                <TouchableOpacity onPress={() => navigation.navigate('NotificationsTab')}>
                  <Text style={styles.linkText}>View All →</Text>
                </TouchableOpacity>
              </View>

              {notifications.length === 0 ? (
                <Text style={styles.mutedBody}>
                  No order notifications yet. Updates about approvals, roasting, delivery &amp; Proof of Delivery will appear here.
                </Text>
              ) : (
                <View style={{ gap: 8 }}>
                  {notifications.map((n) => (
                    <TouchableOpacity
                      key={n.id}
                      onPress={() => openNotification(n)}
                      style={[
                        styles.notifItem,
                        !n.isRead && {
                          backgroundColor: 'rgba(212, 149, 90, 0.12)',
                          borderColor: 'rgba(212, 149, 90, 0.42)',
                        },
                      ]}
                    >
                      <View style={styles.notifTopRow}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1, minWidth: 0 }}>
                          {!n.isRead && <View style={styles.unreadDot} />}
                          <Text
                            style={[
                              styles.notifTitle,
                              { fontWeight: n.isRead ? '600' : '800' },
                            ]}
                            numberOfLines={1}
                          >
                            {n.title}
                          </Text>
                        </View>
                        <Text style={styles.notifTime}>{formatDateTime(n.createdAt)}</Text>
                      </View>
                      <Text style={styles.notifMsg} numberOfLines={2}>
                        {n.message}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </Card>

            {/* Recent Orders */}
            <Card style={[styles.sectionCard, { flexGrow: 1 }]}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Recent Orders</Text>
                <TouchableOpacity onPress={() => navigation.navigate('OrdersTab')}>
                  <Text style={styles.linkText}>View All →</Text>
                </TouchableOpacity>
              </View>

              {orders.length === 0 ? (
                <EmptyState
                  emoji="📭"
                  title="No orders yet."
                  action={
                    <TouchableOpacity onPress={() => navigation.navigate('CatalogTab')}>
                      <Text style={[styles.linkText, { fontSize: 14 }]}>Browse Catalog →</Text>
                    </TouchableOpacity>
                  }
                />
              ) : (
                <View style={{ gap: 10 }}>
                  {orders.slice(0, 5).map((order) => (
                    <TouchableOpacity
                      key={order.id}
                      onPress={() => navigation.navigate('OrderDetail', { orderId: order.id })}
                    >
                      <SubPanel style={styles.orderRow}>
                        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
                          <Text style={styles.orderNo}>{order.orderNo}</Text>
                          <StatusPill status={order.status} />
                        </View>
                        <View style={{ alignItems: 'flex-end', gap: 4 }}>
                          <Text style={styles.orderAmt}>{formatETB(order.totalAmount)}</Text>
                          <Text style={styles.orderDate}>{formatDate(order.createdAt)}</Text>
                        </View>
                      </SubPanel>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </Card>
          </ResponsiveGrid>

          {/* Quick Bottom CTAs */}
          <View style={styles.bottomActions}>
            <PrimaryButton
              title="☕ Browse Catalog & Order"
              onPress={() => navigation.navigate('CatalogTab')}
              style={{ flex: 1, minWidth: 180 }}
            />
            <SecondaryButton
              title="🧾 View Invoices"
              onPress={() => navigation.navigate('InvoicesTab')}
              style={{ flex: 1, minWidth: 160 }}
            />
          </View>
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bgBase },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  header: { gap: 8 },
  greeting: { color: colors.text1, fontSize: 22, fontWeight: '800' },
  sub: { color: colors.text2, fontSize: 13.5, lineHeight: 19 },
  headerActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sectionCard: { padding: 16 },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  cardTitle: { color: colors.text1, fontSize: 16, fontWeight: '800' },
  unreadPill: {
    backgroundColor: colors.red,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
  },
  unreadPillText: { color: colors.white, fontSize: 11, fontWeight: '800' },
  linkText: { color: colors.portalAccent, fontSize: 13, fontWeight: '700' },
  mutedBody: { color: colors.text2, fontSize: 13, lineHeight: 19, paddingVertical: 6 },
  notifItem: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: colors.bgCard2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  notifTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.portalAccent },
  notifTitle: { color: colors.text1, fontSize: 13.5, flex: 1 },
  notifTime: { color: colors.text3, fontSize: 11 },
  notifMsg: { color: colors.text2, fontSize: 12.5, lineHeight: 18 },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  orderNo: { color: colors.portalAccent, fontSize: 14.5, fontWeight: '800' },
  orderAmt: { color: colors.text1, fontSize: 14.5, fontWeight: '800' },
  orderDate: { color: colors.text2, fontSize: 12 },
  bottomActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});

