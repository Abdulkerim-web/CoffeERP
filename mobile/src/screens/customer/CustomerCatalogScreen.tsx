import React, { useCallback, useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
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
} from '../../components/UI';
import { useResponsive } from '../../hooks/useResponsive';
import api from '../../services/api';
import { colors, radius } from '../../theme/tokens';
import { CatalogOrigin } from '../../types';
import { formatETB } from '../../utils/formatters';

export default function CustomerCatalogScreen() {
  const navigation = useNavigation<any>();
  const { cardColumns, isCompact } = useResponsive();
  const [origins, setOrigins] = useState<CatalogOrigin[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'RAW' | 'ROASTED'>('ALL');
  const [search, setSearch] = useState('');

  const fetchCatalog = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const res = await api.get('/portal/catalog');
      const data = res.data?.data ?? res.data;
      setOrigins(Array.isArray(data) ? data : []);
    } catch {
      setError('Failed to load catalog. Please refresh.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchCatalog(false);
    }, [fetchCatalog]),
  );

  const filteredOrigins = useMemo(() => {
    return origins
      .filter((o) => o.portal_price_lists && o.portal_price_lists.length > 0)
      .filter(
        (o) =>
          !search.trim() ||
          `${o.displayName} ${o.region || ''}`.toLowerCase().includes(search.trim().toLowerCase()),
      )
      .map((o) => ({
        ...o,
        portal_price_lists: o.portal_price_lists.filter(
          (p) => categoryFilter === 'ALL' || p.productCategory === categoryFilter,
        ),
      }))
      .filter((o) => o.portal_price_lists.length > 0);
  }, [origins, categoryFilter, search]);

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={() => fetchCatalog(true)}>
      <View style={styles.header}>
        <Text style={[styles.title, isCompact && { fontSize: 19.5 }]}>☕ Coffee Catalog</Text>
        <Text style={styles.sub}>
          Available Ethiopian specialty coffee selections &amp; current commercial pricing
        </Text>
        <View style={styles.headerActions}>
          <SecondaryButton
            title={refreshing ? 'Refreshing...' : '↻ Refresh Availability'}
            onPress={() => fetchCatalog(true)}
            disabled={refreshing}
            style={{ flex: 1, minWidth: 165 }}
          />
          {origins.length > 0 && (
            <PrimaryButton
              title="+ Place Order"
              onPress={() => navigation.navigate('PlaceOrder')}
              style={{ flex: 1, minWidth: 140 }}
            />
          )}
        </View>
      </View>

      <ErrorBanner message={error} />

      {loading ? (
        <LoadingCard text="Loading available coffees..." />
      ) : origins.length === 0 ? (
        <EmptyState
          emoji="☕"
          title="Fresh coffee is on its way."
          subtitle="There are currently no coffee selections available for ordering. We're preparing our next batch of carefully roasted coffee. Please check back soon."
          action={
            <PrimaryButton
              title={refreshing ? 'Checking Availability...' : '↻ Refresh Availability'}
              onPress={() => fetchCatalog(true)}
              loading={refreshing}
            />
          }
        />
      ) : (
        <>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search origin or region..."
            placeholderTextColor={colors.text3}
            style={styles.searchInput}
          />

          <View style={styles.filterRow}>
            {(['ALL', 'ROASTED', 'RAW'] as const).map((cat) => {
              const active = categoryFilter === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  onPress={() => setCategoryFilter(cat)}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                >
                  <Text style={[styles.filterText, active && { color: colors.white }]}>
                    {cat === 'ALL'
                      ? 'All Products'
                      : cat === 'ROASTED'
                        ? '🔥 Roasted Coffee'
                        : '🌱 Green Coffee (Raw)'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {filteredOrigins.length === 0 ? (
            <EmptyState
              emoji="☕"
              title="No matches"
              subtitle="No available coffee selections match your current filter."
            />
          ) : (
            <ResponsiveGrid columns={cardColumns} gap={14}>
              {filteredOrigins.map((origin) => (
                <Card key={origin.id} style={[styles.originCard, { flexGrow: 1 }]}>
                  {/* Coffee Brown Header */}
                  <View style={styles.originBanner}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.originName}>{origin.displayName}</Text>
                      <Text style={styles.originRegion}>📍 {origin.region || 'Ethiopia'}</Text>
                    </View>
                    <View style={styles.availBadge}>
                      <Text style={styles.availText}>✓ Available</Text>
                    </View>
                  </View>

                  <View style={styles.originBody}>
                    {origin.description ? (
                      <Text style={styles.originDesc}>{origin.description}</Text>
                    ) : null}

                    <View style={{ gap: 10 }}>
                      {origin.portal_price_lists.map((p) => (
                        <View
                          key={p.id}
                          style={[
                            styles.priceRow,
                            isCompact && { flexDirection: 'column', alignItems: 'flex-start' },
                          ]}
                        >
                          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                            <Text style={styles.configTitle}>
                              {p.productCategory === 'RAW'
                                ? '🌱 Green (Raw)'
                                : `🔥 ${p.roastLevel?.replace('_', ' ')} · ${p.productForm === 'GROUND' ? 'Ground' : 'Whole Bean'}${p.packagingTier ? ` · ${p.packagingTier}` : ''}`}
                            </Text>
                            {p.productCategory === 'ROASTED' && (
                              <View
                                style={[
                                  styles.modeBadge,
                                  {
                                    backgroundColor:
                                      p.fulfillmentMode === 'IN_STOCK'
                                        ? colors.greenDim
                                        : colors.amberDim,
                                  },
                                ]}
                              >
                                <Text
                                  style={{
                                    fontSize: 11,
                                    fontWeight: '700',
                                    color:
                                      p.fulfillmentMode === 'IN_STOCK'
                                        ? colors.greenSoft
                                        : colors.amberLight,
                                  }}
                                >
                                  {p.fulfillmentMode === 'IN_STOCK'
                                    ? '✓ In Stock'
                                    : '🔥 Freshly Roasted on Order'}
                                </Text>
                              </View>
                            )}
                          </View>

                          <View
                            style={[
                              { alignItems: 'flex-end', gap: 6 },
                              isCompact && {
                                width: '100%',
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                              },
                            ]}
                          >
                            <Text style={styles.priceValue}>{formatETB(p.pricePerKg)} / kg</Text>
                            <TouchableOpacity
                              onPress={() =>
                                navigation.navigate('PlaceOrder', {
                                  originId: origin.id,
                                  productCategory: p.productCategory,
                                  roastLevel: p.roastLevel ?? undefined,
                                  productForm: p.productForm ?? undefined,
                                  packagingTier: p.packagingTier ?? undefined,
                                })
                              }
                              style={styles.orderBtn}
                            >
                              <Text style={styles.orderBtnText}>Order →</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                </Card>
              ))}
            </ResponsiveGrid>
          )}
        </>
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
  headerActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
  searchInput: {
    backgroundColor: colors.bgCard2,
    borderWidth: 1,
    borderColor: colors.border2,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text1,
    fontSize: 14,
  },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border2,
    backgroundColor: colors.bgCard,
  },
  filterChipActive: {
    borderColor: colors.portalAccent,
    backgroundColor: colors.portalAccentDeep,
  },
  filterText: { color: colors.text1, fontSize: 12.5, fontWeight: '700' },
  originCard: { padding: 0, overflow: 'hidden' },
  originBanner: {
    backgroundColor: '#5c3118',
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  originName: { color: colors.white, fontSize: 17.5, fontWeight: '800' },
  originRegion: { color: '#f3dec9', fontSize: 13, marginTop: 3 },
  availBadge: {
    backgroundColor: 'rgba(16,185,129,0.24)',
    borderColor: 'rgba(16,185,129,0.45)',
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  availText: { color: '#d1fae5', fontSize: 11, fontWeight: '700' },
  originBody: { padding: 14 },
  originDesc: { color: colors.text2, fontSize: 13, lineHeight: 19, marginBottom: 12 },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 10,
    backgroundColor: colors.bgCard2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  configTitle: { color: colors.text1, fontSize: 13.5, fontWeight: '700', lineHeight: 19 },
  modeBadge: {
    alignSelf: 'flex-start',
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  priceValue: { color: colors.portalAccent, fontSize: 14.5, fontWeight: '800' },
  orderBtn: {
    backgroundColor: colors.portalAccentDeep,
    borderRadius: 7,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  orderBtnText: { color: colors.white, fontSize: 12, fontWeight: '700' },
});

