import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import {
  Card,
  EmptyState,
  ErrorBanner,
  InputField,
  LoadingCard,
  PortalModal,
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
import {
  PurchaseRequestItem,
  SupplierPayableRef,
  SupplierPaymentItem,
} from '../../types';
import { extractApiError, formatDate, formatETB } from '../../utils/formatters';

export default function SupplierPortalScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { kpiColumns, isCompact } = useResponsive();
  const user = useAuthStore((s) => s.user);
  const [portalTab, setPortalTab] = useState<'requests' | 'payments'>(
    route.params?.tab === 'payments' ? 'payments' : 'requests',
  );
  const [requests, setRequests] = useState<PurchaseRequestItem[]>([]);
  const [payables, setPayables] = useState<SupplierPayableRef[]>([]);
  const [supplierPayments, setSupplierPayments] = useState<SupplierPaymentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [responding, setResponding] = useState(false);
  const [error, setError] = useState('');

  // Request detail & action modals
  const [selectedRequest, setSelectedRequest] = useState<PurchaseRequestItem | null>(null);
  const [actionModal, setActionModal] = useState<'accept' | 'reject' | 'counter' | null>(null);
  const [actionNotes, setActionNotes] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [proposedQty, setProposedQty] = useState('');
  const [proposedPrice, setProposedPrice] = useState('');
  const [proposedDate, setProposedDate] = useState('');
  const [modalError, setModalError] = useState('');

  // Payment confirm / dispute modal
  const [paymentModal, setPaymentModal] = useState<{
    mode: 'confirm' | 'dispute';
    payment: SupplierPaymentItem;
  } | null>(null);
  const [paymentNote, setPaymentNote] = useState('');

  useEffect(() => {
    if (route.params?.tab === 'payments' || route.params?.tab === 'requests') {
      setPortalTab(route.params.tab);
    }
  }, [route.params?.tab]);

  const loadRequests = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const [r, p] = await Promise.all([
        api.get('/purchasing-requests/supplier/my-requests'),
        api
          .get('/supplier-portal/payments')
          .catch(() => ({ data: { data: { payables: [], payments: [] } } })),
      ]);
      const reqList = r.data?.data ?? r.data;
      const payData = p.data?.data ?? p.data ?? {};
      setRequests(Array.isArray(reqList) ? reqList : []);
      setPayables(Array.isArray(payData.payables) ? payData.payables : []);
      setSupplierPayments(Array.isArray(payData.payments) ? payData.payments : []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load supplier portal data.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadRequests(false);
    }, [loadRequests]),
  );

  async function handleAccept() {
    if (!selectedRequest) return;
    setModalError('');
    setResponding(true);
    try {
      await api.put(`/purchasing-requests/supplier/${selectedRequest.id}/accept`, {
        notes: actionNotes.trim(),
      });
      setActionModal(null);
      setSelectedRequest(null);
      await loadRequests(true);
    } catch (err) {
      setModalError(extractApiError(err, 'Failed to accept request'));
    } finally {
      setResponding(false);
    }
  }

  async function handleReject() {
    if (!selectedRequest) return;
    if (!rejectReason.trim()) {
      setModalError('Please provide a rejection reason.');
      return;
    }
    setModalError('');
    setResponding(true);
    try {
      await api.put(`/purchasing-requests/supplier/${selectedRequest.id}/reject`, {
        reason: rejectReason.trim(),
      });
      setActionModal(null);
      setSelectedRequest(null);
      await loadRequests(true);
    } catch (err) {
      setModalError(extractApiError(err, 'Failed to reject request'));
    } finally {
      setResponding(false);
    }
  }

  async function handleCounterpropose() {
    if (!selectedRequest) return;
    setModalError('');
    setResponding(true);
    try {
      await api.put(`/purchasing-requests/supplier/${selectedRequest.id}/counterpropose`, {
        proposedQuantityKg: parseFloat(proposedQty || String(selectedRequest.quantityKg)),
        proposedPricePerKg: parseFloat(
          proposedPrice || String(selectedRequest.estimatedPricePerKg),
        ),
        proposedDeliveryDate: proposedDate.trim() || undefined,
        notes: actionNotes.trim(),
      });
      setActionModal(null);
      setSelectedRequest(null);
      await loadRequests(true);
    } catch (err) {
      setModalError(extractApiError(err, 'Failed to submit counterproposal'));
    } finally {
      setResponding(false);
    }
  }

  async function handleConfirmPayment() {
    if (!paymentModal) return;
    setModalError('');
    setResponding(true);
    try {
      await api.post(`/supplier-portal/payments/${paymentModal.payment.id}/confirm`, {
        notes: paymentNote.trim() || undefined,
      });
      setPaymentModal(null);
      setPaymentNote('');
      await loadRequests(true);
    } catch (err) {
      setModalError(extractApiError(err, 'Failed to confirm payment receipt'));
    } finally {
      setResponding(false);
    }
  }

  async function handleDisputePayment() {
    if (!paymentModal) return;
    if (!paymentNote.trim() || paymentNote.trim().length < 5) {
      setModalError('Please enter a clear discrepancy reason (at least 5 characters).');
      return;
    }
    setModalError('');
    setResponding(true);
    try {
      await api.post(`/supplier-portal/payments/${paymentModal.payment.id}/dispute`, {
        reason: paymentNote.trim(),
      });
      setPaymentModal(null);
      setPaymentNote('');
      await loadRequests(true);
    } catch (err) {
      setModalError(extractApiError(err, 'Failed to submit discrepancy report'));
    } finally {
      setResponding(false);
    }
  }

  const stats = {
    pending: requests.filter((r) => r.supplierStatus === 'PENDING').length,
    accepted: requests.filter((r) => r.supplierStatus === 'ACCEPTED').length,
    counterproposed: requests.filter((r) => r.supplierStatus === 'COUNTERPROPOSED').length,
    rejected: requests.filter((r) => r.supplierStatus === 'REJECTED').length,
  };

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={() => loadRequests(true)}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.title, isCompact && { fontSize: 19.5 }]}>🏭 Supplier Portal</Text>
        <Text style={styles.sub}>
          Welcome, {user?.name} — Manage purchasing requests &amp; confirm payment receipts
        </Text>

        {/* Tab Switcher matching SupplierPortalPage.tsx */}
        <View style={styles.tabsRow}>
          <TouchableOpacity
            onPress={() => {
              setPortalTab('requests');
              navigation.setParams({ tab: 'requests' });
            }}
            style={[
              styles.tabBtn,
              portalTab === 'requests' && {
                borderColor: colors.amber,
                backgroundColor: colors.amberDim,
              },
            ]}
          >
            <Text
              style={[
                styles.tabText,
                portalTab === 'requests' && { color: colors.amberLight },
              ]}
            >
              📋 Purchasing Requests ({requests.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              setPortalTab('payments');
              navigation.setParams({ tab: 'payments' });
            }}
            style={[
              styles.tabBtn,
              portalTab === 'payments' && {
                borderColor: colors.green,
                backgroundColor: colors.greenDim,
              },
            ]}
          >
            <Text
              style={[
                styles.tabText,
                portalTab === 'payments' && { color: colors.greenLight },
              ]}
            >
              💳 Payments &amp; Confirmations ({supplierPayments.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ErrorBanner message={error} />

      {loading ? (
        <LoadingCard text="Loading supplier portal..." />
      ) : portalTab === 'requests' ? (
        <>
          {/* 4 KPI Stat Cards */}
          <ResponsiveGrid columns={kpiColumns} gap={10}>
            <StatCard label="Pending Response" value={stats.pending} color="#f97316" emoji="⏳" />
            <StatCard label="Accepted" value={stats.accepted} color="#10b981" emoji="✅" />
            <StatCard
              label="Counterproposed"
              value={stats.counterproposed}
              color="#8b5cf6"
              emoji="💬"
            />
            <StatCard label="Rejected" value={stats.rejected} color="#ef4444" emoji="❌" />
          </ResponsiveGrid>

          <Card>
            <Text style={styles.sectionTitle}>All Requests</Text>
            {requests.length === 0 ? (
              <EmptyState
                emoji="📭"
                title="No purchasing requests yet"
                subtitle="New requests from the manager will appear here"
              />
            ) : (
              <View style={{ gap: 10 }}>
                {requests.map((req) => (
                  <TouchableOpacity
                    key={req.id}
                    activeOpacity={0.8}
                    onPress={() => {
                      setSelectedRequest(req);
                      setActionModal(null);
                      setModalError('');
                    }}
                  >
                    <SubPanel style={{ gap: 8 }}>
                      <View style={styles.rowBetween}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.reqNo}>{req.requestNo}</Text>
                          <Text style={styles.reqMeta}>
                            {req.coffee_origins?.name || 'Coffee'} •{' '}
                            {Number(req.quantityKg || 0).toLocaleString()} kg @{' '}
                            {formatETB(req.estimatedPricePerKg)}/kg
                          </Text>
                        </View>
                        <StatusPill status={req.supplierStatus} />
                      </View>

                      <View style={styles.metaGrid}>
                        <View>
                          <Text style={styles.smallLabel}>Total Value</Text>
                          <Text style={styles.smallVal}>{formatETB(req.totalEstimated)}</Text>
                        </View>
                        <View>
                          <Text style={styles.smallLabel}>Created</Text>
                          <Text style={styles.smallVal}>{formatDate(req.createdAt)}</Text>
                        </View>
                        {req.responseDeadline ? (
                          <View>
                            <Text style={styles.smallLabel}>Deadline</Text>
                            <Text style={styles.smallVal}>{formatDate(req.responseDeadline)}</Text>
                          </View>
                        ) : null}
                      </View>
                    </SubPanel>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </Card>
        </>
      ) : (
        <View style={{ gap: 14 }}>
          {/* Recorded Payments */}
          <Card>
            <Text style={styles.sectionTitle}>💳 Recorded Payments &amp; Receipt Confirmation</Text>
            {supplierPayments.length === 0 ? (
              <Text style={styles.emptyText}>
                No disbursements have been recorded for your account yet.
              </Text>
            ) : (
              <View style={{ gap: 12 }}>
                {supplierPayments.map((sp) => {
                  const payable = sp.supplier_payables ?? sp.payables;
                  const grnNo =
                    payable?.receiving_records?.grnNo ||
                    payables.find((x) => x.id === payable?.id)?.receiving_records?.grnNo ||
                    '—';
                  return (
                    <SubPanel key={sp.id} style={{ gap: 8 }}>
                      <View style={styles.rowBetween}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.payNo}>{sp.paymentNo}</Text>
                          <Text style={styles.smallLabel}>
                            {payable?.payableNo || '—'} · GRN: {grnNo} · PO:{' '}
                            {payable?.purchase_orders?.orderNo || '—'}
                          </Text>
                        </View>
                        <StatusPill status={sp.status} />
                      </View>

                      <View style={styles.rowBetween}>
                        <Text style={{ color: colors.green, fontSize: 16, fontWeight: '800' }}>
                          {formatETB(sp.amount)}
                        </Text>
                        <Text style={styles.smallVal}>
                          {sp.method} · {sp.reference || 'No ref'}
                        </Text>
                      </View>

                      <Text style={styles.smallLabel}>
                        Payment Date: {formatDate(sp.paymentDate)}
                      </Text>

                      {sp.disputeReason ? (
                        <Text style={{ color: colors.redLight, fontSize: 12.5 }}>
                          ⚠️ Discrepancy: {sp.disputeReason}
                        </Text>
                      ) : null}

                      {sp.status !== 'SUPPLIER_CONFIRMED' ? (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                          <PrimaryButton
                            title="✅ Confirm Receipt"
                            onPress={() => {
                              setPaymentNote('');
                              setModalError('');
                              setPaymentModal({ mode: 'confirm', payment: sp });
                            }}
                            color={colors.green}
                            style={{ flex: 1, minWidth: 140 }}
                          />
                          <SecondaryButton
                            title="⚠️ Discrepancy"
                            onPress={() => {
                              setPaymentNote('');
                              setModalError('');
                              setPaymentModal({ mode: 'dispute', payment: sp });
                            }}
                            borderColor={colors.red}
                            textColor={colors.redLight}
                            style={{ flex: 1, minWidth: 130 }}
                          />
                        </View>
                      ) : (
                        <Text style={{ color: colors.greenLight, fontSize: 12.5, fontWeight: '700' }}>
                          ✅ Confirmed{' '}
                          {sp.supplierConfirmedAt ? formatDate(sp.supplierConfirmedAt) : ''}
                        </Text>
                      )}
                    </SubPanel>
                  );
                })}
              </View>
            )}
          </Card>

          {/* Payables Summary */}
          <Card>
            <Text style={styles.sectionTitle}>📄 Payables &amp; Settlement Summary</Text>
            {payables.length === 0 ? (
              <Text style={styles.emptyText}>No payables on file.</Text>
            ) : (
              <View style={{ gap: 10 }}>
                {payables.map((p, i) => (
                  <SubPanel key={p.id || i} style={{ gap: 6 }}>
                    <View style={styles.rowBetween}>
                      <Text style={{ color: colors.amber, fontWeight: '800', fontSize: 14 }}>
                        {p.payableNo}
                      </Text>
                      <StatusPill status={p.status || 'PENDING'} />
                    </View>
                    <Text style={styles.smallLabel}>
                      GRN: {p.receiving_records?.grnNo || '—'} · PO:{' '}
                      {p.purchase_orders?.orderNo || '—'}
                    </Text>
                    <View style={styles.metaGrid}>
                      <Text style={styles.smallVal}>Total: {formatETB(p.totalAmount)}</Text>
                      <Text style={[styles.smallVal, { color: colors.green }]}>
                        Paid: {formatETB(p.paidAmount)}
                      </Text>
                      <Text style={[styles.smallVal, { color: colors.amberLight }]}>
                        Balance: {formatETB(p.balance)}
                      </Text>
                    </View>
                  </SubPanel>
                ))}
              </View>
            )}
          </Card>
        </View>
      )}

      {/* Request Details Modal */}
      <PortalModal
        visible={Boolean(selectedRequest && !actionModal)}
        onClose={() => setSelectedRequest(null)}
        title={selectedRequest?.requestNo || 'Purchasing Request'}
        icon="📋"
      >
        {selectedRequest && (
          <View style={{ gap: 12 }}>
            <StatusPill status={selectedRequest.supplierStatus} />
            <SubPanel>
              <Text style={styles.smallLabel}>COFFEE ORIGIN</Text>
              <Text style={styles.detailVal}>
                {selectedRequest.coffee_origins?.name || 'Coffee'}
              </Text>
            </SubPanel>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <SubPanel style={{ flex: 1 }}>
                <Text style={styles.smallLabel}>QUANTITY</Text>
                <Text style={styles.detailVal}>
                  {Number(selectedRequest.quantityKg || 0).toLocaleString()} kg
                </Text>
              </SubPanel>
              <SubPanel style={{ flex: 1 }}>
                <Text style={styles.smallLabel}>PRICE PER KG</Text>
                <Text style={styles.detailVal}>
                  {formatETB(selectedRequest.estimatedPricePerKg)}
                </Text>
              </SubPanel>
            </View>
            <SubPanel>
              <Text style={styles.smallLabel}>TOTAL VALUE</Text>
              <Text style={{ color: colors.green, fontSize: 19, fontWeight: '800', marginTop: 2 }}>
                {formatETB(selectedRequest.totalEstimated)}
              </Text>
            </SubPanel>

            {selectedRequest.qualityRequirements ? (
              <SubPanel>
                <Text style={styles.smallLabel}>QUALITY REQUIREMENTS</Text>
                <Text style={{ color: colors.text1, fontSize: 13.5, marginTop: 3 }}>
                  {selectedRequest.qualityRequirements}
                </Text>
              </SubPanel>
            ) : null}

            {selectedRequest.notes ? (
              <SubPanel>
                <Text style={styles.smallLabel}>MANAGER NOTES</Text>
                <Text style={{ color: colors.text1, fontSize: 13.5, marginTop: 3 }}>
                  {selectedRequest.notes}
                </Text>
              </SubPanel>
            ) : null}

            {selectedRequest.supplierStatus === 'PENDING' && (
              <View style={{ gap: 8, marginTop: 6 }}>
                <PrimaryButton
                  title="✅ Accept Request"
                  onPress={() => {
                    setActionNotes('');
                    setModalError('');
                    setActionModal('accept');
                  }}
                  color={colors.green}
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <PrimaryButton
                    title="💬 Counter"
                    onPress={() => {
                      setProposedQty(String(selectedRequest.quantityKg));
                      setProposedPrice(String(selectedRequest.estimatedPricePerKg));
                      setProposedDate('');
                      setActionNotes('');
                      setModalError('');
                      setActionModal('counter');
                    }}
                    color={colors.purple}
                    style={{ flex: 1 }}
                  />
                  <PrimaryButton
                    title="❌ Reject"
                    onPress={() => {
                      setRejectReason('');
                      setModalError('');
                      setActionModal('reject');
                    }}
                    color={colors.red}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>
            )}
          </View>
        )}
      </PortalModal>

      {/* Accept Request Modal */}
      <PortalModal
        visible={actionModal === 'accept'}
        onClose={() => setActionModal(null)}
        title="Accept Request"
        icon="✅"
      >
        <Text style={{ color: colors.text2, fontSize: 13.5, marginBottom: 12 }}>
          You are accepting the request with the original terms.
        </Text>
        <InputField
          label="Notes (Optional)"
          value={actionNotes}
          onChangeText={setActionNotes}
          placeholder="Any additional comments..."
          multiline
        />
        <ErrorBanner message={modalError} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <SecondaryButton
            title="Cancel"
            onPress={() => setActionModal(null)}
            disabled={responding}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            title={responding ? 'Accepting...' : 'Confirm Accept'}
            onPress={handleAccept}
            loading={responding}
            color={colors.green}
            style={{ flex: 1 }}
          />
        </View>
      </PortalModal>

      {/* Reject Request Modal */}
      <PortalModal
        visible={actionModal === 'reject'}
        onClose={() => setActionModal(null)}
        title="Reject Request"
        icon="❌"
      >
        <Text style={{ color: colors.text2, fontSize: 13.5, marginBottom: 12 }}>
          Please provide a reason for rejection.
        </Text>
        <InputField
          label="Rejection Reason *"
          value={rejectReason}
          onChangeText={setRejectReason}
          placeholder="Explain why you cannot fulfill this request..."
          multiline
        />
        <ErrorBanner message={modalError} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <SecondaryButton
            title="Cancel"
            onPress={() => setActionModal(null)}
            disabled={responding}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            title={responding ? 'Rejecting...' : 'Confirm Reject'}
            onPress={handleReject}
            loading={responding}
            color={colors.red}
            style={{ flex: 1 }}
          />
        </View>
      </PortalModal>

      {/* Counterproposal Modal */}
      <PortalModal
        visible={actionModal === 'counter'}
        onClose={() => setActionModal(null)}
        title="Submit Counterproposal"
        icon="💬"
      >
        <Text style={{ color: colors.text2, fontSize: 13.5, marginBottom: 12 }}>
          Propose alternative terms for this request.
        </Text>
        <InputField
          label="Proposed Quantity (kg)"
          value={proposedQty}
          onChangeText={setProposedQty}
          keyboardType="decimal-pad"
        />
        <InputField
          label="Proposed Price per kg (ETB)"
          value={proposedPrice}
          onChangeText={setProposedPrice}
          keyboardType="decimal-pad"
        />
        <InputField
          label="Proposed Delivery Date (YYYY-MM-DD)"
          value={proposedDate}
          onChangeText={setProposedDate}
          placeholder="2026-12-15"
        />
        <InputField
          label="Notes"
          value={actionNotes}
          onChangeText={setActionNotes}
          placeholder="Explain your counterproposal..."
          multiline
        />
        <ErrorBanner message={modalError} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <SecondaryButton
            title="Cancel"
            onPress={() => setActionModal(null)}
            disabled={responding}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            title={responding ? 'Submitting...' : 'Submit Proposal'}
            onPress={handleCounterpropose}
            loading={responding}
            color={colors.purple}
            style={{ flex: 1 }}
          />
        </View>
      </PortalModal>

      {/* Payment Confirm / Dispute Modal */}
      <PortalModal
        visible={Boolean(paymentModal)}
        onClose={() => setPaymentModal(null)}
        title={
          paymentModal?.mode === 'confirm'
            ? 'Confirm Payment Receipt'
            : 'Report Payment Discrepancy'
        }
        icon={paymentModal?.mode === 'confirm' ? '✅' : '⚠️'}
      >
        {paymentModal && (
          <View>
            <Text style={{ color: colors.text2, fontSize: 13.5, marginBottom: 12 }}>
              Payment <Text style={{ color: colors.text1, fontWeight: '800' }}>{paymentModal.payment.paymentNo}</Text>{' '}
              — <Text style={{ color: colors.green, fontWeight: '800' }}>{formatETB(paymentModal.payment.amount)}</Text>{' '}
              ({paymentModal.payment.method})
            </Text>
            <InputField
              label={
                paymentModal.mode === 'confirm'
                  ? 'Confirmation Note (optional)'
                  : 'Discrepancy Reason (required) *'
              }
              value={paymentNote}
              onChangeText={setPaymentNote}
              placeholder={
                paymentModal.mode === 'confirm'
                  ? 'e.g. Received in our CBE account'
                  : 'Describe the discrepancy (wrong amount, not received, etc.)'
              }
              multiline
            />
            <ErrorBanner message={modalError} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <SecondaryButton
                title="Cancel"
                onPress={() => setPaymentModal(null)}
                disabled={responding}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title={
                  responding
                    ? 'Saving...'
                    : paymentModal.mode === 'confirm'
                      ? 'Confirm Receipt'
                      : 'Submit Discrepancy'
                }
                onPress={
                  paymentModal.mode === 'confirm' ? handleConfirmPayment : handleDisputePayment
                }
                loading={responding}
                color={paymentModal.mode === 'confirm' ? colors.green : colors.red}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        )}
      </PortalModal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bgBase },
  content: { padding: 16, paddingBottom: 36, gap: 14 },
  header: { gap: 6 },
  title: { color: colors.text1, fontSize: 22, fontWeight: '800' },
  sub: { color: colors.text2, fontSize: 13.5, lineHeight: 19 },
  tabsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  tabBtn: {
    flex: 1,
    minWidth: 145,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.border2,
    backgroundColor: colors.bgCard,
    alignItems: 'center',
  },
  tabText: { color: colors.text2, fontSize: 12.5, fontWeight: '700', textAlign: 'center' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sectionTitle: { color: colors.text1, fontSize: 16, fontWeight: '800', marginBottom: 12 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  reqNo: { color: colors.indigoSoft, fontSize: 15, fontWeight: '800' },
  reqMeta: { color: colors.text2, fontSize: 13, marginTop: 3 },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  smallLabel: { color: colors.text2, fontSize: 11.5 },
  smallVal: { color: colors.text1, fontSize: 13, fontWeight: '700' },
  payNo: { color: colors.indigoLight, fontSize: 15, fontWeight: '800' },
  emptyText: { color: colors.text2, fontSize: 13.5, textAlign: 'center', paddingVertical: 20 },
  detailVal: { color: colors.text1, fontSize: 15, fontWeight: '700', marginTop: 2 },
});

