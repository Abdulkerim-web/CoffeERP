import React, { useEffect, useMemo, useState } from 'react';
import {
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
  Card,
  EmptyState,
  ErrorBanner,
  InputField,
  LoadingCard,
  PrimaryButton,
  ScreenContainer,
  SecondaryButton,
  SelectField,
  SubPanel,
} from '../../components/UI';
import { useResponsive } from '../../hooks/useResponsive';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { colors } from '../../theme/tokens';
import { CartLine, CatalogOrigin } from '../../types';
import { extractApiError, formatETB } from '../../utils/formatters';

const ROAST_LABELS: Record<string, string> = {
  LIGHT: 'Light Roast',
  MEDIUM: 'Medium Roast',
  MEDIUM_DARK: 'Medium-Dark Roast',
  DARK: 'Dark Roast',
};

const FORM_LABELS: Record<string, string> = {
  WHOLE_BEAN: 'Whole Bean',
  GROUND: 'Ground',
};

const PKG_LABELS: Record<string, string> = {
  BRANDED: 'Branded Packaging',
  TRANSPARENT: 'Transparent Packaging',
};

export default function CustomerPlaceOrderScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { isCompact } = useResponsive();
  const navState = route.params || {};
  const preselectedOrigin: string = navState.originId ?? '';
  const { refreshUnreadCount } = useAuthStore();

  const [origins, setOrigins] = useState<CatalogOrigin[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [productCategory, setProductCategory] = useState<'RAW' | 'ROASTED'>(
    navState.productCategory || 'ROASTED',
  );
  const [originId, setOriginId] = useState(preselectedOrigin);
  const [roastLevel, setRoastLevel] = useState(navState.roastLevel || '');
  const [productForm, setProductForm] = useState(navState.productForm || '');
  const [packagingTier, setPackagingTier] = useState(navState.packagingTier || '');
  const [quantityKg, setQuantityKg] = useState(10);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [fulfillmentType, setFulfillmentType] = useState<'DELIVERY' | 'PICKUP'>('DELIVERY');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [isUrgent, setIsUrgent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function loadCatalog(isRefresh = false) {
    if (isRefresh) setRefreshing(true);
    else setLoadingCatalog(true);
    try {
      const res = await api.get('/portal/catalog');
      const data = res.data?.data ?? res.data;
      const list: CatalogOrigin[] = Array.isArray(data)
        ? data.filter((o: CatalogOrigin) => o.portal_price_lists && o.portal_price_lists.length > 0)
        : [];
      setOrigins(list);

      if (list.length > 0) {
        const hasRequestedCat = list.some((o) =>
          o.portal_price_lists.some((p) => p.productCategory === productCategory),
        );
        const activeCat: 'RAW' | 'ROASTED' = hasRequestedCat
          ? productCategory
          : list[0].portal_price_lists[0].productCategory;
        if (activeCat !== productCategory) setProductCategory(activeCat);

        const catOrigins = list.filter((o) =>
          o.portal_price_lists.some((p) => p.productCategory === activeCat),
        );
        const chosenOrigin =
          catOrigins.find((o) => o.id === (originId || preselectedOrigin)) ?? catOrigins[0];
        if (chosenOrigin) {
          setOriginId(chosenOrigin.id);
          if (activeCat === 'ROASTED') {
            const firstRoasted =
              chosenOrigin.portal_price_lists.find(
                (p) =>
                  p.productCategory === 'ROASTED' &&
                  (!roastLevel || p.roastLevel === roastLevel) &&
                  (!productForm || p.productForm === productForm) &&
                  (!packagingTier || p.packagingTier === packagingTier),
              ) ?? chosenOrigin.portal_price_lists.find((p) => p.productCategory === 'ROASTED');
            if (firstRoasted) {
              setRoastLevel(firstRoasted.roastLevel || '');
              setProductForm(firstRoasted.productForm || '');
              setPackagingTier(firstRoasted.packagingTier || '');
            }
          }
        }
      }
    } catch {
      setOrigins([]);
    } finally {
      setLoadingCatalog(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadCatalog(false);
  }, []);

  useEffect(() => {
    if (!navState.originId && !navState.productCategory) return;
    if (navState.productCategory) setProductCategory(navState.productCategory);
    if (navState.originId) setOriginId(navState.originId);
    if (navState.roastLevel !== undefined) setRoastLevel(navState.roastLevel || '');
    if (navState.productForm !== undefined) setProductForm(navState.productForm || '');
    if (navState.packagingTier !== undefined) setPackagingTier(navState.packagingTier || '');
  }, [
    navState.originId,
    navState.productCategory,
    navState.roastLevel,
    navState.productForm,
    navState.packagingTier,
  ]);

  const availableCategories = useMemo(() => {
    const cats = new Set<'RAW' | 'ROASTED'>();
    origins.forEach((o) => o.portal_price_lists.forEach((p) => cats.add(p.productCategory)));
    return Array.from(cats);
  }, [origins]);

  const availableOrigins = useMemo(() => {
    return origins.filter((o) =>
      o.portal_price_lists.some((p) => p.productCategory === productCategory),
    );
  }, [origins, productCategory]);

  const selectedOrigin = availableOrigins.find((o) => o.id === originId) ?? null;

  const roastedOptionsForOrigin = useMemo(() => {
    if (!selectedOrigin || productCategory !== 'ROASTED') return [];
    return selectedOrigin.portal_price_lists.filter((p) => p.productCategory === 'ROASTED');
  }, [selectedOrigin, productCategory]);

  const availableRoastLevels = useMemo(
    () =>
      Array.from(new Set(roastedOptionsForOrigin.map((p) => p.roastLevel).filter(Boolean))) as string[],
    [roastedOptionsForOrigin],
  );

  const availableForms = useMemo(
    () =>
      Array.from(
        new Set(
          roastedOptionsForOrigin
            .filter((p) => !roastLevel || p.roastLevel === roastLevel)
            .map((p) => p.productForm)
            .filter(Boolean),
        ),
      ) as string[],
    [roastedOptionsForOrigin, roastLevel],
  );

  const availablePackaging = useMemo(
    () =>
      Array.from(
        new Set(
          roastedOptionsForOrigin
            .filter(
              (p) =>
                (!roastLevel || p.roastLevel === roastLevel) &&
                (!productForm || p.productForm === productForm),
            )
            .map((p) => p.packagingTier)
            .filter(Boolean),
        ),
      ) as string[],
    [roastedOptionsForOrigin, roastLevel, productForm],
  );

  const matchedPrice = useMemo(() => {
    if (!selectedOrigin) return null;
    if (productCategory === 'RAW') {
      return selectedOrigin.portal_price_lists.find((p) => p.productCategory === 'RAW') ?? null;
    }
    return (
      selectedOrigin.portal_price_lists.find(
        (p) =>
          p.productCategory === 'ROASTED' &&
          p.roastLevel === roastLevel &&
          p.productForm === productForm &&
          p.packagingTier === packagingTier,
      ) ?? null
    );
  }, [selectedOrigin, productCategory, roastLevel, productForm, packagingTier]);

  function handleCategoryChange(cat: 'RAW' | 'ROASTED') {
    setProductCategory(cat);
    setError('');
    const matchingOrigins = origins.filter((o) =>
      o.portal_price_lists.some((p) => p.productCategory === cat),
    );
    const nextOrig = matchingOrigins.find((o) => o.id === originId) ?? matchingOrigins[0];
    setOriginId(nextOrig?.id ?? '');
    if (cat === 'ROASTED' && nextOrig) {
      const firstRoasted = nextOrig.portal_price_lists.find((p) => p.productCategory === 'ROASTED');
      if (firstRoasted) {
        setRoastLevel(firstRoasted.roastLevel || '');
        setProductForm(firstRoasted.productForm || '');
        setPackagingTier(firstRoasted.packagingTier || '');
      }
    }
  }

  function handleOriginChange(newOriginId: string) {
    setOriginId(newOriginId);
    setError('');
    if (productCategory === 'ROASTED') {
      const orig = availableOrigins.find((o) => o.id === newOriginId);
      const firstRoasted = orig?.portal_price_lists.find((p) => p.productCategory === 'ROASTED');
      if (firstRoasted) {
        setRoastLevel(firstRoasted.roastLevel || '');
        setProductForm(firstRoasted.productForm || '');
        setPackagingTier(firstRoasted.packagingTier || '');
      }
    }
  }

  function handleRoastChange(nextRoast: string) {
    setRoastLevel(nextRoast);
    const match = roastedOptionsForOrigin.find((p) => p.roastLevel === nextRoast);
    if (match) {
      setProductForm(match.productForm || '');
      setPackagingTier(match.packagingTier || '');
    }
  }

  function handleFormChange(nextForm: string) {
    setProductForm(nextForm);
    const match = roastedOptionsForOrigin.find(
      (p) => p.roastLevel === roastLevel && p.productForm === nextForm,
    );
    if (match) {
      setPackagingTier(match.packagingTier || '');
    }
  }

  function buildCurrentLine(): CartLine | null {
    if (!selectedOrigin || !matchedPrice) return null;
    const qty = Math.floor(Number(quantityKg));
    if (!Number.isFinite(qty) || qty < 1) return null;
    const key =
      productCategory === 'RAW'
        ? `RAW:${selectedOrigin.id}`
        : `ROASTED:${selectedOrigin.id}:${roastLevel}:${productForm}:${packagingTier}`;
    return {
      key,
      originId: selectedOrigin.id,
      originName: selectedOrigin.displayName,
      productCategory,
      ...(productCategory === 'ROASTED' ? { roastLevel, productForm, packagingTier } : {}),
      quantityKg: qty,
      unitPrice: matchedPrice.pricePerKg,
    };
  }

  function addToOrder() {
    setError('');
    const line = buildCurrentLine();
    if (!line) {
      setError('Please select a valid available coffee configuration and whole-number quantity (min 1 kg).');
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.key === line.key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantityKg: next[idx].quantityKg + line.quantityKg };
        return next;
      }
      return [...prev, line];
    });
  }

  const effectiveLines = useMemo(() => {
    if (cart.length > 0) return cart;
    const single = buildCurrentLine();
    return single ? [single] : [];
  }, [cart, selectedOrigin, matchedPrice, productCategory, roastLevel, productForm, packagingTier, quantityKg]);

  const roastedTotalKg = useMemo(
    () =>
      effectiveLines
        .filter((l) => l.productCategory === 'ROASTED')
        .reduce((s, l) => s + l.quantityKg, 0),
    [effectiveLines],
  );

  const urgentEligible = roastedTotalKg > 0 && roastedTotalKg <= 20;

  useEffect(() => {
    if (!urgentEligible && isUrgent) {
      setIsUrgent(false);
    }
  }, [urgentEligible, isUrgent]);

  const subtotal = Number(
    effectiveLines.reduce((s, l) => s + l.unitPrice * l.quantityKg, 0).toFixed(2),
  );
  const vatAmount = Number((subtotal * 0.15).toFixed(2));
  const grandTotal = Number((subtotal + vatAmount).toFixed(2));

  async function handleSubmit() {
    setError('');
    if (effectiveLines.length === 0) {
      setError('Please select an available coffee configuration and quantity (at least 1 kg).');
      return;
    }
    if (fulfillmentType === 'DELIVERY' && !deliveryAddress.trim()) {
      setError('Please enter a delivery address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/portal/orders', {
        lines: effectiveLines.map((l) => ({
          originId: l.originId,
          productCategory: l.productCategory,
          ...(l.productCategory === 'ROASTED'
            ? {
                roastLevel: l.roastLevel,
                productForm: l.productForm,
                packagingTier: l.packagingTier,
              }
            : {}),
          quantityKg: l.quantityKg,
        })),
        fulfillmentType,
        deliveryAddress: fulfillmentType === 'DELIVERY' ? deliveryAddress.trim() : undefined,
        customerInstructions: notes.trim() || undefined,
        isUrgent: urgentEligible ? isUrgent : false,
      });
      refreshUnreadCount();
      const createdId = res.data?.data?.id ?? res.data?.id;
      if (createdId) {
        navigation.replace('OrderDetail', { orderId: createdId });
      } else {
        navigation.goBack();
      }
    } catch (err: any) {
      const status = err?.response?.status;
      const msgText = extractApiError(err, 'Failed to submit order.');
      setError(msgText);
      if (status === 409 || msgText.toLowerCase().includes('available')) {
        await loadCatalog(true);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingCatalog) {
    return (
      <View style={styles.container}>
        <View style={{ padding: 16 }}>
          <LoadingCard text="Checking live coffee availability..." />
        </View>
      </View>
    );
  }

  if (origins.length === 0) {
    return (
      <ScreenContainer maxWidth={920}>
        <SecondaryButton
          title="← Back to Catalog"
          onPress={() => navigation.navigate('CatalogTab')}
          style={{ alignSelf: 'flex-start' }}
        />
        <EmptyState
          emoji="☕"
          title="Fresh coffee is on its way."
          subtitle="There are currently no coffee selections available for ordering. Please check back soon."
          action={
            <PrimaryButton
              title={refreshing ? 'Checking Availability...' : '↻ Refresh Availability'}
              onPress={() => loadCatalog(true)}
              loading={refreshing}
            />
          }
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      keyboardAware
      maxWidth={920}
      refreshing={refreshing}
      onRefresh={() => loadCatalog(true)}
    >
      <View style={styles.header}>
        <Text style={[styles.title, isCompact && { fontSize: 19.5 }]}>🛒 Place New Order</Text>
        <Text style={styles.sub}>Only currently available, priced coffee selections are shown below.</Text>
        <SecondaryButton
          title={refreshing ? 'Refreshing...' : '↻ Refresh Availability'}
          onPress={() => loadCatalog(true)}
          disabled={refreshing}
          style={{ alignSelf: 'flex-start', marginTop: 4 }}
        />
      </View>

        <ErrorBanner message={error} />

        <Card>
          <Text style={styles.label}>Product Category *</Text>
          <View style={styles.catRow}>
            {availableCategories.map((cat) => {
              const active = productCategory === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  onPress={() => handleCategoryChange(cat)}
                  style={[styles.catBtn, active && styles.catBtnActive]}
                >
                  <Text style={[styles.catText, active && { color: colors.portalAccentSoft }]}>
                    {cat === 'ROASTED' ? '🔥 Roasted' : '🌱 Green (Raw)'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <SelectField
            label="Coffee Origin *"
            value={originId}
            options={availableOrigins.map((o) => ({
              label: `${o.displayName} (${o.region || 'Ethiopia'})`,
              value: o.id,
            }))}
            onChange={handleOriginChange}
          />

          {productCategory === 'ROASTED' && (
            <>
              <SelectField
                label="Roast Level *"
                value={roastLevel}
                options={availableRoastLevels.map((r) => ({
                  label: ROAST_LABELS[r] || r,
                  value: r,
                }))}
                onChange={handleRoastChange}
              />
              <SelectField
                label="Product Form *"
                value={productForm}
                options={availableForms.map((f) => ({
                  label: FORM_LABELS[f] || f,
                  value: f,
                }))}
                onChange={handleFormChange}
              />
              <SelectField
                label="Packaging *"
                value={packagingTier}
                options={availablePackaging.map((pkg) => ({
                  label: PKG_LABELS[pkg] || pkg,
                  value: pkg,
                }))}
                onChange={setPackagingTier}
              />
            </>
          )}

          <Text style={styles.label}>Quantity (kg) *</Text>
          <View style={styles.qtyRow}>
            <TouchableOpacity
              onPress={() => setQuantityKg((q) => Math.max(1, q - 1))}
              style={styles.qtyStepBtn}
            >
              <Text style={styles.qtyStepText}>−</Text>
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <InputField
                value={String(quantityKg)}
                onChangeText={(v) => setQuantityKg(Math.max(1, Math.floor(Number(v) || 1)))}
                keyboardType="number-pad"
                style={{ textAlign: 'center', fontWeight: '800', fontSize: 16 }}
              />
            </View>
            <TouchableOpacity
              onPress={() => setQuantityKg((q) => q + 1)}
              style={styles.qtyStepBtn}
            >
              <Text style={styles.qtyStepText}>＋</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.priceActionRow}>
            <Text style={styles.unitPrice}>
              {matchedPrice
                ? `Unit Price: ${formatETB(matchedPrice.pricePerKg)} / kg`
                : 'Configuration unavailable'}
            </Text>
            <SecondaryButton
              title="+ Add Item to Order"
              onPress={addToOrder}
              disabled={!matchedPrice}
              borderColor={colors.portalAccentBorder}
              textColor={colors.portalAccent}
            />
          </View>

          {/* Cart Items */}
          {cart.length > 0 && (
            <SubPanel style={{ marginTop: 14 }}>
              <Text style={styles.cartHeader}>Order Items ({cart.length})</Text>
              {cart.map((item) => (
                <View key={item.key} style={styles.cartLine}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cartName}>{item.originName}</Text>
                    <Text style={styles.cartDesc}>
                      {item.productCategory === 'RAW'
                        ? 'Green (Raw)'
                        : `${ROAST_LABELS[item.roastLevel || ''] || item.roastLevel} · ${FORM_LABELS[item.productForm || ''] || item.productForm} · ${PKG_LABELS[item.packagingTier || ''] || item.packagingTier}`}{' '}
                      × {item.quantityKg} kg
                    </Text>
                  </View>
                  <Text style={styles.cartPrice}>{formatETB(item.unitPrice * item.quantityKg)}</Text>
                  <TouchableOpacity
                    onPress={() => setCart((prev) => prev.filter((x) => x.key !== item.key))}
                    hitSlop={8}
                  >
                    <Text style={{ color: colors.redSoft, fontWeight: '800', fontSize: 16 }}>✕</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </SubPanel>
          )}

          {/* Fulfillment */}
          <View style={{ marginTop: 16 }}>
            <SelectField
              label="Fulfillment Type *"
              value={fulfillmentType}
              options={[
                { label: '🚚 Delivery', value: 'DELIVERY' },
                { label: '🏪 Customer Pickup', value: 'PICKUP' },
              ]}
              onChange={(v) => setFulfillmentType(v as 'DELIVERY' | 'PICKUP')}
            />
          </View>

          {fulfillmentType === 'DELIVERY' && (
            <InputField
              label="Delivery Address *"
              value={deliveryAddress}
              onChangeText={setDeliveryAddress}
              placeholder="Sub-city, street, landmark..."
            />
          )}

          <InputField
            label="Order Instructions (Optional)"
            value={notes}
            onChangeText={setNotes}
            placeholder="Any special delivery or packaging notes..."
            multiline
          />

          {/* Stock / Production Mode Notice */}
          {matchedPrice && productCategory === 'ROASTED' && (
            <View
              style={[
                styles.modeNotice,
                {
                  backgroundColor:
                    matchedPrice.fulfillmentMode === 'IN_STOCK' ? colors.greenDim : colors.amberDim,
                  borderColor:
                    matchedPrice.fulfillmentMode === 'IN_STOCK'
                      ? colors.greenBorder
                      : colors.amberBorder,
                },
              ]}
            >
              <Text
                style={{
                  color:
                    matchedPrice.fulfillmentMode === 'IN_STOCK'
                      ? colors.greenSoft
                      : colors.amberLight,
                  fontSize: 12.5,
                  lineHeight: 18,
                }}
              >
                {matchedPrice.fulfillmentMode === 'IN_STOCK'
                  ? '✓ This roasted selection has finished stock available for fulfillment.'
                  : '🔥 Freshly Roasted Upon Order — Production will be scheduled immediately upon Manager approval.'}
              </Text>
            </View>
          )}

          {/* Urgent Priority Toggle */}
          {roastedTotalKg > 0 && (
            <View
              style={[
                styles.urgentBox,
                isUrgent && urgentEligible && {
                  borderColor: colors.redBorder,
                  backgroundColor: colors.redDim,
                },
              ]}
            >
              <View style={styles.urgentRow}>
                <Text style={[styles.urgentLabel, !urgentEligible && { opacity: 0.65 }]}>
                  ⚡ Urgent Priority Order (≤ 20 kg roasted)
                </Text>
                <Switch
                  value={urgentEligible && isUrgent}
                  onValueChange={setIsUrgent}
                  disabled={!urgentEligible}
                  trackColor={{ false: colors.bgHover, true: colors.red }}
                  thumbColor={colors.white}
                />
              </View>
              <Text
                style={{
                  fontSize: 12,
                  color: urgentEligible ? colors.portalAccent : colors.amberLight,
                  marginTop: 4,
                  lineHeight: 17,
                }}
              >
                {urgentEligible
                  ? `Eligible (${roastedTotalKg} kg roasted ≤ 20 kg limit). Prioritized across approval, roasting, packaging, and fulfillment.`
                  : `Total roasted quantity is ${roastedTotalKg} kg (exceeds the 20 kg urgent limit). Submitted as standard order.`}
              </Text>
            </View>
          )}

          {/* Summary */}
          <SubPanel style={{ marginTop: 16, gap: 6 }}>
            <View style={styles.sumRow}>
              <Text style={styles.sumLabel}>Subtotal</Text>
              <Text style={styles.sumVal}>{formatETB(subtotal, 2)}</Text>
            </View>
            <View style={styles.sumRow}>
              <Text style={styles.sumLabel}>VAT (15%)</Text>
              <Text style={styles.sumVal}>{formatETB(vatAmount, 2)}</Text>
            </View>
            <View style={[styles.sumRow, styles.sumTotalRow]}>
              <Text style={styles.sumTotalLabel}>Estimated Total</Text>
              <Text style={styles.sumTotalVal}>{formatETB(grandTotal, 2)}</Text>
            </View>
          </SubPanel>

          <View style={styles.submitRow}>
            <SecondaryButton
              title="Cancel"
              onPress={() => navigation.goBack()}
              style={{ flex: 1, minWidth: 110 }}
            />
            <PrimaryButton
              title={submitting ? 'Submitting...' : 'Submit Order →'}
              onPress={handleSubmit}
              loading={submitting}
              disabled={effectiveLines.length === 0}
              style={{ flex: 2, minWidth: 170 }}
            />
          </View>
        </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bgBase },
  content: { padding: 16, paddingBottom: 36, gap: 12 },
  header: { gap: 4 },
  title: { color: colors.text1, fontSize: 22, fontWeight: '800' },
  sub: { color: colors.text2, fontSize: 13.5, lineHeight: 19 },
  label: { fontSize: 12, fontWeight: '600', color: colors.text2, marginBottom: 6 },
  catRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  catBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border2,
    backgroundColor: colors.bgCard2,
    alignItems: 'center',
  },
  catBtnActive: {
    borderColor: colors.portalAccent,
    backgroundColor: colors.portalAccentDim,
  },
  catText: { color: colors.text2, fontWeight: '700', fontSize: 13.5 },
  qtyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  qtyStepBtn: {
    width: 44,
    height: 44,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.border2,
    backgroundColor: colors.bgCard2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyStepText: { color: colors.text1, fontSize: 20, fontWeight: '700' },
  priceActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  unitPrice: { color: colors.portalAccent, fontSize: 14, fontWeight: '800' },
  cartHeader: { color: colors.portalAccent, fontSize: 13.5, fontWeight: '800', marginBottom: 6 },
  cartLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  cartName: { color: colors.text1, fontSize: 13.5, fontWeight: '700' },
  cartDesc: { color: colors.text2, fontSize: 12, marginTop: 2 },
  cartPrice: { color: colors.text1, fontSize: 13.5, fontWeight: '800' },
  modeNotice: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 4,
  },
  urgentBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border2,
    backgroundColor: colors.bgCard2,
  },
  urgentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  urgentLabel: { flex: 1, color: colors.text1, fontSize: 13.5, fontWeight: '700' },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sumLabel: { color: colors.text2, fontSize: 13.5 },
  sumVal: { color: colors.text1, fontSize: 13.5, fontWeight: '700' },
  sumTotalRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border2,
    paddingTop: 8,
    marginTop: 4,
  },
  sumTotalLabel: { color: colors.portalAccent, fontSize: 16, fontWeight: '800' },
  sumTotalVal: { color: colors.portalAccent, fontSize: 16, fontWeight: '800' },
  submitRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
});

