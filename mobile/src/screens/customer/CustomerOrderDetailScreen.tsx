import React, { useCallback, useState } from 'react';
import {
  Image,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import MediaPickerField from '../../components/MediaPickerField';
import {
  Card,
  ErrorBanner,
  InputField,
  LoadingCard,
  PrimaryButton,
  ResponsiveGrid,
  ScreenContainer,
  SecondaryButton,
  SelectField,
  StatusPill,
  SubPanel,
} from '../../components/UI';
import { useResponsive } from '../../hooks/useResponsive';
import api, { resolveAssetUrl } from '../../services/api';
import { colors } from '../../theme/tokens';
import { extractApiError, formatDateTime, formatETB } from '../../utils/formatters';
import { appendFileToFormData, PickedMediaFile } from '../../utils/multipart';

const TIMELINE_STEPS = [
  { key: 'PENDING_APPROVAL', label: 'Submitted' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'IN_PRODUCTION', label: 'Roasting' },
  { key: 'PACKED', label: 'Packaged' },
  { key: 'OUT_FOR_DELIVERY', label: 'In Transit' },
  { key: 'DELIVERED', label: 'Delivered (POD)' },
  { key: 'FULFILLED', label: 'Accepted' },
  { key: 'PAID', label: 'Paid' },
];

function getStepIndex(order: any): number {
  const s = order?.status;
  if (s === 'PAID') return 7;
  if (s === 'FULFILLED') return 6;
  if (s === 'DELIVERED') return 5;
  if (s === 'OUT_FOR_DELIVERY') return 4;
  if (s === 'PACKED' || s === 'CONFIRMED') return 3;
  if (s === 'IN_PRODUCTION') return 2;
  if (s === 'APPROVED' || s === 'RESERVED' || s === 'PARTIALLY_FULFILLED') return 1;
  if (s === 'PENDING_APPROVAL') return 0;
  return -1;
}

export default function CustomerOrderDetailScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { metaColumns, isCompact } = useResponsive();
  const orderId: string = route.params?.orderId;

  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Delivery acceptance & problem report
  const [accepting, setAccepting] = useState(false);
  const [acceptNotes, setAcceptNotes] = useState('');
  const [showProblemForm, setShowProblemForm] = useState(false);
  const [problemCategory, setProblemCategory] = useState('QUANTITY_DISCREPANCY');
  const [problemDetails, setProblemDetails] = useState('');
  const [problemFile, setProblemFile] = useState<PickedMediaFile | null>(null);
  const [actionMsg, setActionMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  // Payment receipt submission
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('BANK_TRANSFER');
  const [payDate, setPayDate] = useState(new Date().toISOString().split('T')[0]);
  const [bankRef, setBankRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState<PickedMediaFile | null>(null);
  const [submittingPay, setSubmittingPay] = useState(false);

  // Feedback
  const [feedbackRating, setFeedbackRating] = useState('5');
  const [feedbackComment, setFeedbackComment] = useState('');
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');
  const [feedbackDone, setFeedbackDone] = useState(false);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setLoadError('');
      try {
        const res = await api.get(`/portal/orders/${orderId}`);
        const d = res.data?.data ?? res.data;
        setOrder(d);
        const bal = d?.customer_receivables?.balance ?? d?.totalAmount ?? 0;
        setPayAmount(bal > 0 ? String(bal) : '');
      } catch {
        setLoadError('Order not found or you do not have permission to view it.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [orderId],
  );

  useFocusEffect(
    useCallback(() => {
      load(false);
    }, [load]),
  );

  async function handleAcceptDelivery() {
    setAccepting(true);
    setActionMsg(null);
    try {
      await api.post(`/fulfillment/customer/orders/${orderId}/accept`, {
        notes: acceptNotes.trim() || undefined,
      });
      setActionMsg({ text: 'Delivery accepted. You can now submit your payment receipt below.' });
      await load(true);
    } catch (err) {
      setActionMsg({ text: extractApiError(err, 'Failed to accept delivery'), isError: true });
    } finally {
      setAccepting(false);
    }
  }

  async function handleReportProblem() {
    if (problemDetails.trim().length < 5) {
      setActionMsg({ text: 'Please describe the problem (at least 5 characters).', isError: true });
      return;
    }
    setAccepting(true);
    setActionMsg(null);
    try {
      const fd = new FormData();
      fd.append('category', problemCategory);
      fd.append('details', problemDetails.trim());
      if (problemFile) {
        await appendFileToFormData(fd, 'photo', problemFile);
      }
      await api.post(`/fulfillment/customer/orders/${orderId}/report-problem`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setShowProblemForm(false);
      setProblemDetails('');
      setProblemFile(null);
      setActionMsg({ text: 'Delivery problem reported. Our Operations Manager has been notified.' });
      await load(true);
    } catch (err) {
      setActionMsg({ text: extractApiError(err, 'Failed to report problem'), isError: true });
    } finally {
      setAccepting(false);
    }
  }

  async function handleSubmitPaymentReceipt() {
    if (!receiptFile) {
      setActionMsg({ text: 'Please attach a payment receipt image or PDF.', isError: true });
      return;
    }
    if (!payAmount || Number(payAmount) <= 0) {
      setActionMsg({ text: 'Please enter a valid payment amount.', isError: true });
      return;
    }
    setSubmittingPay(true);
    setActionMsg(null);
    try {
      const fd = new FormData();
      fd.append('amount', payAmount);
      fd.append('paymentMethod', payMethod);
      fd.append('paymentDate', payDate);
      if (bankRef.trim()) fd.append('bankReference', bankRef.trim());
      if (payNotes.trim()) fd.append('notes', payNotes.trim());
      await appendFileToFormData(fd, 'receipt', receiptFile);
      await api.post(`/fulfillment/customer/orders/${orderId}/payment-receipt`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setReceiptFile(null);
      setBankRef('');
      setPayNotes('');
      setActionMsg({
        text: 'Payment receipt submitted for Manager verification. Balances update once Finance posts the verified payment.',
      });
      await load(true);
    } catch (err) {
      setActionMsg({ text: extractApiError(err, 'Failed to submit payment receipt'), isError: true });
    } finally {
      setSubmittingPay(false);
    }
  }

  async function submitFeedback() {
    setSubmittingFeedback(true);
    setFeedbackError('');
    try {
      await api.post(`/portal/orders/${orderId}/feedback`, {
        rating: Number(feedbackRating),
        comment: feedbackComment.trim() || undefined,
      });
      setFeedbackDone(true);
      await load(true);
    } catch (err) {
      setFeedbackError(extractApiError(err, 'Failed to submit feedback.'));
    } finally {
      setSubmittingFeedback(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={{ padding: 16 }}>
          <LoadingCard text="Loading order details..." />
        </View>
      </View>
    );
  }

  if (loadError || !order) {
    return (
      <View style={[styles.container, { padding: 16, gap: 12 }]}>
        <SecondaryButton
          title="← Back to Orders"
          onPress={() => navigation.goBack()}
          style={{ alignSelf: 'flex-start' }}
        />
        <ErrorBanner message={loadError || 'Order not found.'} />
      </View>
    );
  }

  const currentStepIdx = getStepIndex(order);
  const isTerminalNegative = order.status === 'REJECTED' || order.status === 'CANCELLED';
  const del = order.delivery_records;
  const sigUrl = resolveAssetUrl(del?.podSignatureData);
  const podDocUrl = resolveAssetUrl(del?.podDocumentUrl || del?.podPhotoUrl);
  const outstandingBal = Number(order.customer_receivables?.balance ?? order.totalAmount ?? 0);

  return (
    <ScreenContainer
      keyboardAware
      refreshing={refreshing}
      onRefresh={() => load(true)}
    >
      <SecondaryButton
        title="← Back to Orders"
        onPress={() => navigation.goBack()}
        style={{ alignSelf: 'flex-start' }}
      />

      {/* Order Summary */}
      <Card style={{ gap: 14 }}>
        <View style={styles.topRow}>
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <Text style={[styles.orderNo, isCompact && { fontSize: 18.5 }]}>{order.orderNo}</Text>
            <Text style={styles.placedAt}>Placed {formatDateTime(order.createdAt)}</Text>
              <View style={styles.badgeRow}>
                {order.isUrgent && (
                  <View style={styles.urgentBadge}>
                    <Text style={styles.urgentText}>⚡ URGENT PRIORITY</Text>
                  </View>
                )}
                {order.requiresProduction && (
                  <View style={styles.roastBadge}>
                    <Text style={styles.roastText}>🔥 Freshly Roasted on Order</Text>
                  </View>
                )}
              </View>
            </View>
            <StatusPill status={order.status} />
          </View>

          {/* 8-Step Progress Stepper */}
          {!isTerminalNegative && currentStepIdx >= 0 && (
            <SubPanel>
              <Text style={styles.stepHeader}>ORDER PROGRESS</Text>
              <View style={styles.stepsWrap}>
                {TIMELINE_STEPS.map((st, idx) => {
                  const done = idx <= currentStepIdx;
                  const current = idx === currentStepIdx;
                  return (
                    <View
                      key={st.key}
                      style={[
                        styles.stepPill,
                        current
                          ? { backgroundColor: 'rgba(212,149,90,0.22)', borderColor: colors.portalAccent }
                          : done
                            ? { backgroundColor: colors.greenDim, borderColor: colors.greenBorder }
                            : { backgroundColor: 'rgba(255,255,255,0.03)', borderColor: colors.border },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: current ? '800' : '600',
                          color: current
                            ? colors.portalAccentSoft
                            : done
                              ? colors.greenSoft
                              : colors.text3,
                        }}
                      >
                        {done ? '✓' : idx + 1}. {st.label}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </SubPanel>
          )}

          {order.status === 'REJECTED' && order.rejectionReason && (
            <ErrorBanner message={`Rejection Reason: ${order.rejectionReason}`} />
          )}
          {order.status === 'CANCELLED' && order.cancellationReason && (
            <SubPanel>
              <Text style={{ color: colors.text1, fontSize: 13 }}>
                Cancellation Reason: {order.cancellationReason}
              </Text>
            </SubPanel>
          )}

          <ResponsiveGrid columns={metaColumns === 4 ? 3 : metaColumns} gap={8}>
            <SubPanel style={{ flexGrow: 1 }}>
              <Text style={styles.metaLabel}>Fulfillment</Text>
              <Text style={styles.metaVal}>
                {order.fulfillmentType === 'PICKUP' ? '🏪 Pickup' : '🚚 Delivery'}
              </Text>
            </SubPanel>
            <SubPanel style={{ flexGrow: 1 }}>
              <Text style={styles.metaLabel}>Total Amount</Text>
              <Text style={[styles.metaVal, { color: colors.portalAccent, fontSize: 16 }]}>
                {formatETB(order.totalAmount)}
              </Text>
            </SubPanel>
            <SubPanel style={{ flexGrow: 1 }}>
              <Text style={styles.metaLabel}>Payment Terms</Text>
              <Text style={styles.metaVal}>{order.paymentTerms ?? '—'}</Text>
            </SubPanel>
          </ResponsiveGrid>

          {order.deliveryAddress && (
            <View>
              <Text style={styles.metaLabel}>Delivery Address</Text>
              <Text style={{ color: colors.text1, fontSize: 14 }}>{order.deliveryAddress}</Text>
            </View>
          )}
          {order.customerInstructions && (
            <SubPanel>
              <Text style={{ color: colors.text1, fontSize: 13.5, lineHeight: 20 }}>
                <Text style={{ color: colors.portalAccent, fontWeight: '700' }}>Notes: </Text>
                {order.customerInstructions}
              </Text>
            </SubPanel>
          )}
        </Card>

        {/* Line Items */}
        <Card>
          <Text style={styles.cardTitle}>Order Items</Text>
          <View style={{ gap: 10 }}>
            {(order.order_line_items || []).map((line: any) => (
              <SubPanel key={line.id} style={styles.lineItemRow}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text1, fontSize: 14, fontWeight: '700' }}>
                    {line.coffee_origins?.portalDisplayName ?? line.coffee_origins?.name ?? line.originId}
                  </Text>
                  <Text style={{ color: colors.text2, fontSize: 12.5, marginTop: 2 }}>
                    {line.productForm === 'RAW'
                      ? 'Green Coffee (Direct)'
                      : `${line.roastLevel?.replace('_', ' ')} ${line.productForm?.replace('_', ' ')}`}
                  </Text>
                  <Text style={{ color: colors.text2, fontSize: 12, marginTop: 2 }}>
                    {line.weightKg ?? line.quantity} kg @ {formatETB(line.unitPrice)}/kg
                  </Text>
                </View>
                <Text style={{ color: colors.text1, fontSize: 14.5, fontWeight: '800' }}>
                  {formatETB(line.lineTotal)}
                </Text>
              </SubPanel>
            ))}
          </View>
        </Card>

        {actionMsg && <ErrorBanner message={actionMsg.text} isSuccess={!actionMsg.isError} />}

        {/* Delivery & Proof of Delivery (POD) */}
        {del && (
          <Card style={{ gap: 12 }}>
            <View style={styles.topRow}>
              <Text style={[styles.cardTitle, { marginBottom: 0, flex: 1 }]}>
                🚚 Delivery &amp; POD ({del.deliveryNo})
              </Text>
              <StatusPill status={del.customerAcceptanceStatus || del.status} />
            </View>

            {del.status === 'FAILED' && del.failureReason && (
              <ErrorBanner message={`Delivery Issue: ${del.failureReason}`} />
            )}

            <View style={styles.metaGrid}>
              <SubPanel style={styles.metaBox}>
                <Text style={styles.metaLabel}>Prepared Weight</Text>
                <Text style={styles.metaVal}>
                  {order.fulfillment?.netWeightKg ?? del.declaredWeightKg ?? '—'} kg
                </Text>
              </SubPanel>
              <SubPanel style={styles.metaBox}>
                <Text style={styles.metaLabel}>Driver Handover</Text>
                <Text style={styles.metaVal}>
                  {del.driverReceivedWeightKg ?? del.declaredWeightKg ?? '—'} kg
                </Text>
              </SubPanel>
              <SubPanel style={styles.metaBox}>
                <Text style={styles.metaLabel}>Delivered Qty</Text>
                <Text style={styles.metaVal}>{del.deliveredQtyKg ?? '—'} kg</Text>
              </SubPanel>
              <SubPanel style={styles.metaBox}>
                <Text style={styles.metaLabel}>Receiver</Text>
                <Text style={styles.metaVal}>{del.recipientName ?? '—'}</Text>
              </SubPanel>
            </View>

            {sigUrl && (
              <View>
                <Text style={styles.metaLabel}>Customer Signature</Text>
                <Image
                  source={{ uri: sigUrl }}
                  style={styles.signatureImg}
                  resizeMode="contain"
                />
              </View>
            )}

            {podDocUrl && (
              <View style={{ gap: 8 }}>
                <Text style={styles.metaLabel}>Signed Delivery Document / Photo</Text>
                {/\.(png|jpe?g|webp)$/i.test(podDocUrl) && (
                  <Image
                    source={{ uri: podDocUrl }}
                    style={styles.podPhoto}
                    resizeMode="cover"
                  />
                )}
                <SecondaryButton
                  title="📄 View POD Evidence"
                  onPress={() => Linking.openURL(podDocUrl)}
                />
              </View>
            )}

            {del.status === 'DELIVERED' && del.customerAcceptanceStatus === 'PENDING' && (
              <View style={styles.acceptSection}>
                <InputField
                  label="Acceptance Notes (optional)"
                  value={acceptNotes}
                  onChangeText={setAcceptNotes}
                  placeholder="Received in good condition..."
                />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <PrimaryButton
                    title={accepting ? 'Confirming...' : '✅ Accept Delivery'}
                    onPress={handleAcceptDelivery}
                    loading={accepting}
                    color={colors.green}
                    style={{ flex: 1 }}
                  />
                  <SecondaryButton
                    title="⚠️ Report Problem"
                    onPress={() => setShowProblemForm((v) => !v)}
                    borderColor={colors.redBorder}
                    textColor={colors.redSoft}
                    style={{ flex: 1 }}
                  />
                </View>

                {showProblemForm && (
                  <View style={styles.problemBox}>
                    <SelectField
                      label="Problem Category"
                      value={problemCategory}
                      options={[
                        { label: 'Quantity Discrepancy', value: 'QUANTITY_DISCREPANCY' },
                        { label: 'Damaged Sacks / Bags', value: 'DAMAGED_BAGS' },
                        { label: 'Wrong Origin / Product', value: 'WRONG_ORIGIN' },
                        { label: 'Other Issue', value: 'OTHER' },
                      ]}
                      onChange={setProblemCategory}
                    />
                    <InputField
                      label="Details *"
                      value={problemDetails}
                      onChangeText={setProblemDetails}
                      placeholder="Describe the delivery problem..."
                      multiline
                    />
                    <MediaPickerField
                      label="Evidence Photo (optional)"
                      value={problemFile}
                      onChange={setProblemFile}
                    />
                    <PrimaryButton
                      title="Submit Problem Report"
                      onPress={handleReportProblem}
                      loading={accepting}
                      color={colors.red}
                    />
                  </View>
                )}
              </View>
            )}

            {del.customerAcceptanceStatus === 'ACCEPTED' && (
              <Text style={{ color: colors.greenSoft, fontWeight: '700', fontSize: 13.5 }}>
                ✅ Delivery accepted on{' '}
                {del.customerAcceptedAt ? formatDateTime(del.customerAcceptedAt) : ''}
              </Text>
            )}

            {del.customerAcceptanceStatus === 'PROBLEM_REPORTED' && (
              <Text style={{ color: colors.redSoft, fontWeight: '700', fontSize: 13.5 }}>
                ⚠️ Problem Reported ({del.customerProblemCategory}): {del.customerProblemDetails}
              </Text>
            )}
          </Card>
        )}

        {/* Payment Receipt Submission */}
        {del?.customerAcceptanceStatus === 'ACCEPTED' && (
          <Card style={{ gap: 14 }}>
            <Text style={[styles.cardTitle, { marginBottom: 0 }]}>
              💳 Payment Receipt Submission &amp; Verification
            </Text>

            <SubPanel style={styles.paySummaryGrid}>
              <View style={styles.metaBox}>
                <Text style={styles.metaLabel}>Invoice</Text>
                <Text style={styles.metaVal}>
                  {order.customer_receivables?.invoiceNo || 'Pending'}
                </Text>
              </View>
              <View style={styles.metaBox}>
                <Text style={styles.metaLabel}>Order Total</Text>
                <Text style={styles.metaVal}>{formatETB(order.totalAmount)}</Text>
              </View>
              <View style={styles.metaBox}>
                <Text style={styles.metaLabel}>Verified Paid</Text>
                <Text style={[styles.metaVal, { color: colors.greenSoft }]}>
                  {formatETB(order.customer_receivables?.paidAmount || 0)}
                </Text>
              </View>
              <View style={styles.metaBox}>
                <Text style={styles.metaLabel}>Outstanding</Text>
                <Text style={[styles.metaVal, { color: colors.amberLight }]}>
                  {formatETB(outstandingBal)}
                </Text>
              </View>
            </SubPanel>

            {outstandingBal > 0.01 && (
              <View>
                <InputField
                  label="Amount Paid (ETB) *"
                  value={payAmount}
                  onChangeText={setPayAmount}
                  keyboardType="decimal-pad"
                />
                <SelectField
                  label="Payment Method *"
                  value={payMethod}
                  options={[
                    { label: 'Bank Transfer', value: 'BANK_TRANSFER' },
                    { label: 'Cheque', value: 'CHECK' },
                    { label: 'Mobile Money / Telebirr', value: 'MOBILE_MONEY' },
                    { label: 'Cash Deposit', value: 'CASH' },
                  ]}
                  onChange={setPayMethod}
                />
                <InputField
                  label="Payment Date (YYYY-MM-DD) *"
                  value={payDate}
                  onChangeText={setPayDate}
                  placeholder="2026-11-30"
                />
                <InputField
                  label="Bank Reference #"
                  value={bankRef}
                  onChangeText={setBankRef}
                  placeholder="e.g. FT2633..."
                />
                <InputField
                  label="Notes (Optional)"
                  value={payNotes}
                  onChangeText={setPayNotes}
                  placeholder="Optional transfer notes..."
                />
                <MediaPickerField
                  label="Payment Receipt / Transfer Screenshot (Image or PDF) *"
                  value={receiptFile}
                  onChange={setReceiptFile}
                  allowPdf
                />
                <PrimaryButton
                  title={submittingPay ? 'Uploading Receipt...' : '📤 Submit Payment Receipt for Verification'}
                  onPress={handleSubmitPaymentReceipt}
                  loading={submittingPay}
                />
              </View>
            )}

            {Array.isArray(order.payment_submissions) && order.payment_submissions.length > 0 && (
              <View style={{ gap: 8 }}>
                <Text style={styles.metaLabel}>Submitted Payment Receipts</Text>
                {order.payment_submissions.map((s: any) => (
                  <SubPanel key={s.id} style={styles.submissionRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text1, fontWeight: '700', fontSize: 13.5 }}>
                        {s.submissionNo} · {formatETB(s.submittedAmount)} ({s.paymentMethod})
                      </Text>
                      {s.rejectionReason && (
                        <Text style={{ color: colors.redSoft, fontSize: 12, marginTop: 3 }}>
                          Reason: {s.rejectionReason}
                        </Text>
                      )}
                    </View>
                    <StatusPill status={s.status} />
                  </SubPanel>
                ))}
              </View>
            )}
          </Card>
        )}

        {/* Feedback */}
        {(order.status === 'FULFILLED' || order.status === 'PAID') && (
          <Card>
            {order.order_feedback ? (
              <View style={{ gap: 6 }}>
                <Text style={[styles.cardTitle, { marginBottom: 4 }]}>⭐ Your Feedback</Text>
                <Text style={{ color: colors.text1, fontSize: 15 }}>
                  Rating: {'⭐'.repeat(order.order_feedback.rating)}
                </Text>
                {order.order_feedback.comment ? (
                  <Text style={{ color: colors.text2, fontSize: 13.5, lineHeight: 20 }}>
                    {order.order_feedback.comment}
                  </Text>
                ) : null}
              </View>
            ) : feedbackDone ? (
              <Text style={{ color: colors.greenSoft, fontWeight: '700', fontSize: 14 }}>
                ✅ Feedback submitted. Thank you!
              </Text>
            ) : (
              <View>
                <Text style={styles.cardTitle}>⭐ Leave Feedback</Text>
                <SelectField
                  label="Rating"
                  value={feedbackRating}
                  options={[
                    { label: '⭐⭐⭐⭐⭐ Excellent (5)', value: '5' },
                    { label: '⭐⭐⭐⭐ Good (4)', value: '4' },
                    { label: '⭐⭐⭐ Average (3)', value: '3' },
                    { label: '⭐⭐ Below Average (2)', value: '2' },
                    { label: '⭐ Poor (1)', value: '1' },
                  ]}
                  onChange={setFeedbackRating}
                />
                <InputField
                  label="Comments (optional)"
                  value={feedbackComment}
                  onChangeText={setFeedbackComment}
                  placeholder="Share your experience..."
                  multiline
                />
                <ErrorBanner message={feedbackError} />
                <PrimaryButton
                  title={submittingFeedback ? 'Submitting...' : 'Submit Feedback'}
                  onPress={submitFeedback}
                  loading={submittingFeedback}
                />
              </View>
            )}
          </Card>
        )}
      </ScreenContainer>
    );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bgBase },
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  orderNo: { color: colors.text1, fontSize: 21, fontWeight: '800' },
  placedAt: { color: colors.text2, fontSize: 12.5 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  urgentBadge: {
    backgroundColor: colors.redDim,
    borderWidth: 1,
    borderColor: colors.redBorder,
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  urgentText: { color: colors.redSoft, fontSize: 10.5, fontWeight: '800' },
  roastBadge: {
    backgroundColor: colors.amberDim,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  roastText: { color: colors.amberLight, fontSize: 10.5, fontWeight: '700' },
  stepHeader: {
    color: colors.text2,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: 8,
  },
  stepsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stepPill: {
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metaBox: { flex: 1, minWidth: '45%' },
  metaLabel: { color: colors.text2, fontSize: 11.5, marginBottom: 3 },
  metaVal: { color: colors.text1, fontSize: 14, fontWeight: '700' },
  cardTitle: { color: colors.text1, fontSize: 16, fontWeight: '800', marginBottom: 12 },
  lineItemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  signatureImg: {
    width: '100%',
    height: 110,
    backgroundColor: colors.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border2,
  },
  podPhoto: {
    width: '100%',
    height: 180,
    borderRadius: 10,
    backgroundColor: colors.bgBase,
  },
  acceptSection: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 14,
  },
  problemBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 10,
    backgroundColor: 'rgba(239,68,68,0.08)',
    borderWidth: 1,
    borderColor: colors.redBorder,
  },
  paySummaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  submissionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
});

