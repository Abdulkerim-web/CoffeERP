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
  ResponsiveGrid,
  ScreenContainer,
  StatusPill,
  SubPanel,
} from '../../components/UI';
import { useResponsive } from '../../hooks/useResponsive';
import api from '../../services/api';
import { colors } from '../../theme/tokens';
import { PortalInvoice } from '../../types';
import { formatDate, formatETB } from '../../utils/formatters';

export default function CustomerInvoicesScreen() {
  const navigation = useNavigation<any>();
  const { cardColumns, isCompact } = useResponsive();
  const [invoices, setInvoices] = useState<PortalInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchInvoices = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const res = await api.get('/portal/invoices');
      const data = res.data?.data ?? res.data;
      setInvoices(Array.isArray(data) ? data : []);
    } catch {
      setError('Failed to load invoices. Please refresh.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchInvoices(false);
    }, [fetchInvoices]),
  );

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={() => fetchInvoices(true)}>
      <View style={styles.header}>
        <Text style={[styles.title, isCompact && { fontSize: 19.5 }]}>🧾 Invoices</Text>
        <Text style={styles.sub}>
          Review issued invoices, payment balances, and settlement status for your orders.
        </Text>
      </View>

      <ErrorBanner message={error} />

      {loading ? (
        <LoadingCard text="Loading invoices..." />
      ) : invoices.length === 0 ? (
        <EmptyState
          emoji="🧾"
          title="No invoices yet."
          subtitle="Invoices are generated automatically once your delivery is completed."
        />
      ) : (
        <ResponsiveGrid columns={cardColumns} gap={12}>
          {invoices.map((inv) => {
            const linkedOrderId = inv.order?.id ?? inv.orders?.id;
            const linkedOrderNo = inv.order?.orderNo ?? inv.orders?.orderNo;
            const overdue = new Date(inv.dueDate) < new Date() && inv.status !== 'PAID';

            return (
              <Card key={inv.id} style={[styles.invCard, { flexGrow: 1 }]}>
                <View style={styles.topRow}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.invNo}>{inv.invoiceNo}</Text>
                    {linkedOrderId ? (
                      <TouchableOpacity
                        onPress={() => navigation.navigate('OrderDetail', { orderId: linkedOrderId })}
                      >
                        <Text style={styles.orderLink}>Order: {linkedOrderNo} →</Text>
                      </TouchableOpacity>
                    ) : (
                      <Text style={styles.orderRef}>Order: {linkedOrderNo ?? '—'}</Text>
                    )}
                  </View>
                  <StatusPill status={inv.status} />
                </View>

                <SubPanel style={styles.amountsGrid}>
                  <View style={styles.amtCol}>
                    <Text style={styles.amtLabel}>Total</Text>
                    <Text style={styles.amtValue}>{formatETB(inv.totalAmount)}</Text>
                  </View>
                  <View style={styles.amtCol}>
                    <Text style={styles.amtLabel}>Paid</Text>
                    <Text style={[styles.amtValue, { color: colors.greenSoft }]}>
                      {formatETB(inv.paidAmount)}
                    </Text>
                  </View>
                  <View style={styles.amtCol}>
                    <Text style={styles.amtLabel}>Balance</Text>
                    <Text
                      style={[
                        styles.amtValue,
                        { color: (inv.balance ?? 0) > 0 ? colors.redSoft : colors.greenSoft },
                      ]}
                    >
                      {formatETB(inv.balance)}
                    </Text>
                  </View>
                </SubPanel>

                <View style={styles.dateRow}>
                  <Text style={styles.dateText}>Issued: {formatDate(inv.invoiceDate)}</Text>
                  <Text
                    style={[
                      styles.dateText,
                      overdue && { color: colors.redSoft, fontWeight: '700' },
                    ]}
                  >
                    Due: {formatDate(inv.dueDate)}
                    {overdue ? ' (Overdue)' : ''}
                  </Text>
                </View>
              </Card>
            );
          })}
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
  invCard: { gap: 12 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  invNo: { color: colors.text1, fontSize: 16, fontWeight: '800' },
  orderLink: { color: colors.portalAccent, fontSize: 13, fontWeight: '700', marginTop: 3 },
  orderRef: { color: colors.text2, fontSize: 13, marginTop: 3 },
  amountsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
  amtCol: { minWidth: 86, flex: 1 },
  amtLabel: { color: colors.text2, fontSize: 11.5, marginBottom: 3 },
  amtValue: { color: colors.text1, fontSize: 13.5, fontWeight: '800' },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  dateText: { color: colors.text2, fontSize: 12 },
});

