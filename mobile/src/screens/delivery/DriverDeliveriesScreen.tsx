import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import MediaPickerField from '../../components/MediaPickerField';
import SignaturePad from '../../components/SignaturePad';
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
  StatusPill,
  SubPanel,
} from '../../components/UI';
import { useResponsive } from '../../hooks/useResponsive';
import api from '../../services/api';
import { colors } from '../../theme/tokens';
import { DriverDeliveryRecord } from '../../types';
import { extractApiError } from '../../utils/formatters';
import { appendFileToFormData, PickedMediaFile } from '../../utils/multipart';

type FilterTab = 'ACTIVE' | 'DISPUTED' | 'COMPLETED';

export default function DriverDeliveriesScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { cardColumns, metaColumns, isCompact } = useResponsive();
  const [deliveries, setDeliveries] = useState<DriverDeliveryRecord[]>([]);
  const [filter, setFilter] = useState<FilterTab>(
    route.params?.filter === 'DISPUTED' || route.params?.filter === 'COMPLETED'
      ? route.params.filter
      : 'ACTIVE',
  );

  useEffect(() => {
    const incoming = route.params?.filter;
    if (incoming === 'ACTIVE' || incoming === 'DISPUTED' || incoming === 'COMPLETED') {
      setFilter(incoming);
    }
  }, [route.params?.filter]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Handover Modal (never pre-populate receivedWeightKg!)
  const [handoverTarget, setHandoverTarget] = useState<DriverDeliveryRecord | null>(null);
  const [receivedWeightKg, setReceivedWeightKg] = useState('');
  const [handoverNotes, setHandoverNotes] = useState('');
  const [handoverPhoto, setHandoverPhoto] = useState<PickedMediaFile | null>(null);

  // POD Modal + Touch Signature Pad
  const [podTarget, setPodTarget] = useState<DriverDeliveryRecord | null>(null);
  const [recipientName, setRecipientName] = useState('');
  const [deliveredQtyKg, setDeliveredQtyKg] = useState('');
  const [podNotes, setPodNotes] = useState('');
  const [podFile, setPodFile] = useState<PickedMediaFile | null>(null);
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [isDrawingSignature, setIsDrawingSignature] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const r = await api.get('/fulfillment/driver/my-deliveries');
      const list = r.data?.data ?? r.data;
      setDeliveries(Array.isArray(list) ? list : []);
    } catch {
      setDeliveries([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load(false);
    }, [load]),
  );

  async function handleConfirmHandover() {
    if (!handoverTarget) return;
    if (!receivedWeightKg.trim() || Number(receivedWeightKg) <= 0) {
      setErrorMsg('Please enter your actual physically received weight in kg.');
      return;
    }
    setErrorMsg(null);
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('receivedWeightKg', receivedWeightKg.trim());
      if (handoverNotes.trim()) fd.append('notes', handoverNotes.trim());
      if (handoverPhoto) {
        await appendFileToFormData(fd, 'photo', handoverPhoto);
      }
      await api.post(`/fulfillment/driver/${handoverTarget.id}/handover`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setHandoverTarget(null);
      setReceivedWeightKg('');
      setHandoverNotes('');
      setHandoverPhoto(null);
      await load(true);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Failed to record handover'));
    } finally {
      setSaving(false);
    }
  }

  async function handleStartDelivery(deliveryId: string) {
    if (saving) return;
    setSaving(true);
    try {
      await api.post(`/fulfillment/driver/${deliveryId}/start`);
      await load(true);
    } catch (err) {
      Alert.alert('Cannot start delivery', extractApiError(err, 'Cannot start delivery'));
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitPod() {
    if (!podTarget) return;
    setErrorMsg(null);
    if (!recipientName.trim()) {
      setErrorMsg('Receiver name is required for Proof of Delivery.');
      return;
    }
    if (!deliveredQtyKg.trim() || Number(deliveredQtyKg) <= 0) {
      setErrorMsg('Please enter a valid delivered quantity (kg).');
      return;
    }
    if (!signatureData && !podFile) {
      setErrorMsg(
        'Please capture a customer signature OR upload a signed receiving photo/document.',
      );
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('recipientName', recipientName.trim());
      fd.append('deliveredQtyKg', deliveredQtyKg.trim());
      if (podNotes.trim()) fd.append('notes', podNotes.trim());
      if (signatureData) fd.append('signatureData', signatureData);
      if (podFile) {
        await appendFileToFormData(fd, 'podDocument', podFile);
      }
      await api.post(`/fulfillment/driver/${podTarget.id}/pod`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPodTarget(null);
      setPodFile(null);
      setSignatureData(null);
      await load(true);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Failed to submit Proof of Delivery'));
    } finally {
      setSaving(false);
    }
  }

  const activeCount = deliveries.filter(
    (d) => d.status !== 'DELIVERED' && d.handoverStatus !== 'DISPUTED',
  ).length;
  const disputedCount = deliveries.filter((d) => d.handoverStatus === 'DISPUTED').length;
  const completedCount = deliveries.filter((d) => d.status === 'DELIVERED').length;

  const filtered = deliveries.filter((d) => {
    if (filter === 'COMPLETED') return d.status === 'DELIVERED';
    if (filter === 'DISPUTED') return d.handoverStatus === 'DISPUTED';
    return d.status !== 'DELIVERED' && d.handoverStatus !== 'DISPUTED';
  });

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={() => load(true)}>
      <View style={styles.header}>
        <Text style={[styles.title, isCompact && { fontSize: 19.5 }]}>🚚 My Delivery Tasks</Text>
        <Text style={styles.sub}>
          Verify warehouse handover weight, start your route, and capture Proof of Delivery
        </Text>

        {/* 3 Large Mobile-Friendly Filter Tabs */}
        <View style={styles.filterGrid}>
          {(
            [
              { key: 'ACTIVE', label: `Active (${activeCount})` },
              { key: 'DISPUTED', label: `Discrepancies (${disputedCount})` },
              { key: 'COMPLETED', label: `Completed (${completedCount})` },
            ] as { key: FilterTab; label: string }[]
          ).map((t) => {
            const active = filter === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                onPress={() => {
                  setFilter(t.key);
                  navigation.setParams({ filter: t.key });
                }}
                style={[styles.filterTab, active && styles.filterTabActive]}
              >
                <Text
                  style={[styles.filterText, active && { color: colors.amberLight }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {loading ? (
        <LoadingCard text="Loading your deliveries..." />
      ) : filtered.length === 0 ? (
        <EmptyState emoji="🚚" title="No deliveries in this view." />
      ) : (
        <ResponsiveGrid columns={cardColumns} gap={14}>
          {filtered.map((d) => {
            const ord = d.orders;
            const origins = Array.from(
              new Set(
                (ord?.order_line_items || [])
                  .map((l) => l.coffee_origins?.name)
                  .filter(Boolean),
              ),
            ).join(', ');
            const needsHandover = d.status === 'ASSIGNED' && d.handoverStatus === 'PENDING';
            const isDisputed = d.handoverStatus === 'DISPUTED';
            const readyToStart =
              d.status === 'ASSIGNED' && ['CONFIRMED', 'RESOLVED'].includes(d.handoverStatus);
            const inTransit = d.status === 'OUT_FOR_DELIVERY';

            return (
              <Card key={d.id} style={{ gap: 12, flexGrow: 1 }}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.delNo}>
                      {d.deliveryNo} · {ord?.orderNo}
                    </Text>
                    <Text style={styles.customerName}>{ord?.customers?.name || 'Customer'}</Text>
                    <Text style={styles.addrText}>
                      📍 {d.deliveryAddress || ord?.deliveryAddress || ord?.customers?.address || 'Customer address'}
                    </Text>
                  </View>
                  <StatusPill status={isDisputed ? 'DISPUTED' : d.status} />
                </View>

                <SubPanel>
                  <ResponsiveGrid columns={metaColumns === 4 ? 2 : metaColumns} gap={10}>
                    <View>
                      <Text style={styles.infoLabel}>Coffee</Text>
                      <Text style={styles.infoVal}>{origins || 'Coffee'}</Text>
                    </View>
                    <View>
                      <Text style={styles.infoLabel}>Declared Qty</Text>
                      <Text style={[styles.infoVal, { color: colors.amber }]}>
                        {d.declaredWeightKg ?? '—'} kg
                      </Text>
                    </View>
                    <View>
                      <Text style={styles.infoLabel}>Storekeeper</Text>
                      <Text style={styles.infoVal}>
                        {d.fulfillment?.storekeeper?.name || 'Warehouse'}
                      </Text>
                    </View>
                    <View>
                      <Text style={styles.infoLabel}>Handover</Text>
                      <Text style={styles.infoVal}>{d.handoverStatus}</Text>
                    </View>
                  </ResponsiveGrid>
                </SubPanel>

                {isDisputed && (
                  <ErrorBanner
                    message={`⚠️ Delivery Blocked — Handover Discrepancy Open. Declared ${d.declaredWeightKg} kg vs Your Reported ${d.driverReceivedWeightKg} kg. Awaiting Manager resolution.`}
                  />
                )}

                {needsHandover && (
                  <PrimaryButton
                    title="⚖️ Verify Custody Handover Weight"
                    onPress={() => {
                      setHandoverTarget(d);
                      setReceivedWeightKg('');
                      setHandoverNotes('');
                      setHandoverPhoto(null);
                      setErrorMsg(null);
                    }}
                    color={colors.indigo}
                  />
                )}

                {readyToStart && (
                  <PrimaryButton
                    title={saving ? 'Starting...' : '🚚 START DELIVERY'}
                    onPress={() => handleStartDelivery(d.id)}
                    loading={saving}
                    color={colors.amber}
                  />
                )}

                {inTransit && (
                  <PrimaryButton
                    title="✍️ Capture POD & Complete Handover"
                    onPress={() => {
                      setPodTarget(d);
                      setRecipientName(d.recipientName || ord?.customers?.name || '');
                      setDeliveredQtyKg(String(d.declaredWeightKg || ''));
                      setPodNotes('');
                      setPodFile(null);
                      setSignatureData(null);
                      setErrorMsg(null);
                    }}
                    color={colors.green}
                  />
                )}

                {d.status === 'DELIVERED' && (
                  <Text style={{ color: colors.greenLight, fontSize: 13, fontWeight: '700' }}>
                    ✅ POD Submitted ({d.deliveredQtyKg ?? d.declaredWeightKg} kg to {d.recipientName}) · Customer Acceptance: {d.customerAcceptanceStatus}
                  </Text>
                )}
              </Card>
            );
          })}
        </ResponsiveGrid>
      )}

      {/* CUSTODY HANDOVER MODAL */}
      <PortalModal
        visible={Boolean(handoverTarget)}
        onClose={() => setHandoverTarget(null)}
        title="Custody Handover Verification"
        icon="⚖️"
      >
        <ErrorBanner message={errorMsg} />
        <View style={styles.declaredBox}>
          <Text style={styles.declaredLabel}>STOREKEEPER DECLARED WEIGHT</Text>
          <Text style={styles.declaredVal}>{handoverTarget?.declaredWeightKg} kg</Text>
        </View>

        <InputField
          label="My Physically Received Weight (kg) *"
          value={receivedWeightKg}
          onChangeText={setReceivedWeightKg}
          keyboardType="decimal-pad"
          placeholder="Weigh & enter exact kg received"
          style={{ fontSize: 16, fontWeight: '700' }}
        />

        <InputField
          label="Handover Notes / Discrepancy Explanation"
          value={handoverNotes}
          onChangeText={setHandoverNotes}
          placeholder="Explain if weight differs..."
          multiline
        />

        <MediaPickerField
          label="Scale / Bag Photo (Optional)"
          value={handoverPhoto}
          onChange={setHandoverPhoto}
        />

        <PrimaryButton
          title={saving ? 'Submitting...' : 'Confirm Physical Handover'}
          onPress={handleConfirmHandover}
          loading={saving}
          color={colors.indigo}
        />
      </PortalModal>

      {/* PROOF OF DELIVERY MODAL WITH TOUCH SIGNATURE PAD */}
      <PortalModal
        visible={Boolean(podTarget)}
        onClose={() => setPodTarget(null)}
        title="Proof of Delivery (POD)"
        icon="✍️"
        scrollEnabled={!isDrawingSignature}
      >
        <ErrorBanner message={errorMsg} />

        <InputField
          label="Receiver Name *"
          value={recipientName}
          onChangeText={setRecipientName}
        />

        <InputField
          label="Delivered Qty (kg) *"
          value={deliveredQtyKg}
          onChangeText={setDeliveredQtyKg}
          keyboardType="decimal-pad"
        />

        <SignaturePad
          onChange={setSignatureData}
          onDrawingChange={setIsDrawingSignature}
        />

        <MediaPickerField
          label="Signed Receiving Paper / Photo (Camera or File)"
          value={podFile}
          onChange={setPodFile}
          allowPdf
        />

        <InputField
          label="Delivery Notes"
          value={podNotes}
          onChangeText={setPodNotes}
          placeholder="Delivered in good condition..."
        />

        <PrimaryButton
          title={saving ? 'Submitting POD...' : 'Submit Proof of Delivery'}
          onPress={handleSubmitPod}
          loading={saving}
          color={colors.green}
        />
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
  filterGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  filterTab: {
    flex: 1,
    minWidth: 100,
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border2,
    backgroundColor: colors.bgCard,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  filterTabActive: {
    borderColor: colors.amber,
    backgroundColor: colors.amberDim,
  },
  filterText: { color: colors.text2, fontSize: 12, fontWeight: '700' },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  delNo: { color: colors.indigoLight, fontSize: 13.5, fontWeight: '800' },
  customerName: { color: colors.text1, fontSize: 17, fontWeight: '800', marginTop: 2 },
  addrText: { color: colors.text2, fontSize: 13, marginTop: 3 },
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  infoCell: { width: '47%' },
  infoLabel: { color: colors.text2, fontSize: 11.5 },
  infoVal: { color: colors.text1, fontSize: 13.5, fontWeight: '700', marginTop: 2 },
  declaredBox: {
    padding: 14,
    borderRadius: 10,
    backgroundColor: 'rgba(99,102,241,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(99,102,241,0.35)',
    alignItems: 'center',
    marginBottom: 14,
  },
  declaredLabel: { color: colors.text2, fontSize: 11, fontWeight: '700', letterSpacing: 0.7 },
  declaredVal: { color: colors.indigoLight, fontSize: 28, fontWeight: '900', marginTop: 4 },
});

