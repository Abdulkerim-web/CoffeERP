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
  StatusPill,
} from '../../components/UI';
import { useResponsive } from '../../hooks/useResponsive';
import api from '../../services/api';
import { colors } from '../../theme/tokens';
import { formatDate, formatETB } from '../../utils/formatters';

export default function CustomerOrdersScreen() {
  const navigation = useNavigation<any>();
  const { cardColumns, isCompact } = useResponsive();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchOrders = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const res = await api.get('/portal/orders');
      const data = res.data?.data ?? res.data;
      setOrders(Array.isArray(data) ? data : []);
    } catch {
      setError('Failed to load your orders. Please refresh.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchOrders(false);
    }, [fetchOrders]),
  );

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={() => fetchOrders(true)}>
      <View style={styles.header}>
        <Text style={[styles.title, isCompact && { fontSize: 19.5 }]}>📦 My Orders</Text>
        <Text style={styles.sub}>
          Track approval, roasting, packaging, dispatch, and Proof of Delivery status for every order.
        </Text>
        <PrimaryButton
          title="+ Place New Order"
          onPress={() => navigation.navigate('PlaceOrder')}
          style={{ marginTop: 6, alignSelf: 'flex-start', minWidth: 180 }}
        />
      </View>

      <ErrorBanner message={error} />

      {loading ? (
        <LoadingCard text="Loading orders..." />
      ) : orders.length === 0 ? (
        <EmptyState
          emoji="📭"
          title="You haven't placed any orders yet."
          action={
            <PrimaryButton
              title="Browse Catalog"
              onPress={() => navigation.navigate('CatalogTab')}
            />
          }
        />
      ) : (
        <ResponsiveGrid columns={cardColumns} gap={12}>
          {orders.map((order) => (
            <TouchableOpacity
              key={order.id}
              activeOpacity={0.8}
              style={{ flexGrow: 1 }}
              onPress={() => navigation.navigate('OrderDetail', { orderId: order.id })}
            >
              <Card style={[styles.orderCard, { flexGrow: 1 }]}>
                <View style={styles.topRow}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.orderNo}>{order.orderNo}</Text>
                    <View style={styles.badgeRow}>
                      {order.isUrgent && (
                        <View style={styles.urgentBadge}>
                          <Text style={styles.urgentText}>⚡ URGENT</Text>
                        </View>
                      )}
                      {order.requiresProduction && (
                        <View style={styles.roastBadge}>
                          <Text style={styles.roastText}>🔥 Fresh Roast</Text>
                        </View>
                      )}
                    </View>
                  </View>
                  <StatusPill status={order.status} />
                </View>

                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>
                    {order.fulfillmentType === 'PICKUP' ? '🏪 Pickup' : '🚚 Delivery'} · {formatDate(order.createdAt)}
                  </Text>
                  <Text style={styles.amount}>{formatETB(order.totalAmount)}</Text>
                </View>

                <Text style={styles.detailsLink}>View Details →</Text>
              </Card>
            </TouchableOpacity>
          ))}
        </ResponsiveGrid>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bgBase },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  header: { gap: 6 },
  title: { color: colors.text1, fontSize: 22, fontWeight: '800' },
  sub: { color: colors.text2, fontSize: 13.5, lineHeight: 19 },
  orderCard: { gap: 10 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  orderNo: { color: colors.portalAccent, fontSize: 16, fontWeight: '800' },
  badgeRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 5 },
  urgentBadge: {
    backgroundColor: colors.redDim,
    borderWidth: 1,
    borderColor: colors.redBorder,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  urgentText: { color: colors.redSoft, fontSize: 10, fontWeight: '800' },
  roastBadge: {
    backgroundColor: colors.amberDim,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  roastText: { color: colors.amberLight, fontSize: 10, fontWeight: '700' },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  metaText: { color: colors.text2, fontSize: 13 },
  amount: { color: colors.text1, fontSize: 16, fontWeight: '800' },
  detailsLink: { color: colors.portalAccent, fontSize: 13, fontWeight: '700', textAlign: 'right' },
});

