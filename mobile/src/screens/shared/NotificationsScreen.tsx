import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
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
  LoadingCard,
  ResponsiveGrid,
  ScreenContainer,
  SecondaryButton,
  SelectField,
  StatCard,
} from '../../components/UI';
import { useResponsive } from '../../hooks/useResponsive';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { colors } from '../../theme/tokens';
import { PortalNotification } from '../../types';
import { timeAgo } from '../../utils/formatters';
import {
  getNotificationOutcomeBadge,
  getNotificationTarget,
  NOTIF_TYPE_CONFIG,
} from '../../utils/notificationNav';

type ViewFilter = 'all' | 'unread' | 'read' | 'action_required' | 'urgent';

const PRIORITY_STYLE: Record<string, { label: string; color: string; bg: string }> = {
  CRITICAL: { label: 'CRITICAL', color: '#ef4444', bg: 'rgba(239,68,68,0.16)' },
  HIGH: { label: 'HIGH', color: '#f59e0b', bg: 'rgba(245,158,11,0.16)' },
  MEDIUM: { label: 'MEDIUM', color: '#3b82f6', bg: 'rgba(59,130,246,0.14)' },
  LOW: { label: 'LOW', color: '#94a3b8', bg: 'rgba(148,163,184,0.14)' },
};

function derivePriority(n: PortalNotification): 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' {
  if (n.priority && PRIORITY_STYLE[n.priority]) return n.priority;
  const text = `${n.title || ''} ${n.message || ''}`.toLowerCase();
  if (text.includes('failed') || text.includes('zero stock') || text.includes('critical')) {
    return 'CRITICAL';
  }
  if (
    n.actionRequired ||
    n.type === 'APPROVAL' ||
    n.type === 'STOCK_ALERT' ||
    text.includes('approval required') ||
    text.includes('rejected')
  ) {
    return 'HIGH';
  }
  if (n.type === 'GENERAL' || text.includes('completed')) return 'LOW';
  return 'MEDIUM';
}

function isActionRequired(n: PortalNotification): boolean {
  if (typeof n.actionRequired === 'boolean') return n.actionRequired;
  const text = `${n.title || ''} ${n.message || ''}`.toLowerCase();
  return (
    text.includes('approval required') ||
    text.includes('awaiting') ||
    text.includes('action required') ||
    text.includes('resubmitted') ||
    text.includes('failed')
  );
}

export default function NotificationsScreen() {
  const navigation = useNavigation<any>();
  const { kpiColumns, isCompact } = useResponsive();
  const { user, setUnreadCount } = useAuthStore();
  const [data, setData] = useState<PortalNotification[]>([]);
  const [totalUnread, setTotalUnread] = useState(0);
  const [countByType, setCountByType] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<ViewFilter>('all');
  const [typeFilter, setTypeFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const params: Record<string, any> = { page, limit: 30 };
        if (typeFilter) params.type = typeFilter;
        if (priorityFilter) params.priority = priorityFilter;
        if (searchTerm.trim()) params.search = searchTerm.trim();

        const [notifRes, countRes, unreadRes] = await Promise.all([
          api.get('/notifications', { params }),
          api.get('/notifications/count-by-type'),
          api.get('/notifications/count'),
        ]);

        const list: PortalNotification[] = Array.isArray(notifRes.data?.data)
          ? notifRes.data.data
          : notifRes.data?.data?.data ?? [];
        setData(list);
        setTotalPages(Math.max(1, Number(notifRes.data?.meta?.totalPages || 1)));
        setCountByType(countRes.data?.data || {});
        const unread = Number(
          unreadRes.data?.data?.count ?? list.filter((n) => !n.isRead).length,
        );
        setTotalUnread(unread);
        setUnreadCount(unread);
      } catch {
        setData([]);
        setCountByType({});
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [page, typeFilter, priorityFilter, searchTerm, setUnreadCount],
  );

  useFocusEffect(
    useCallback(() => {
      load(false);
    }, [load]),
  );

  async function markRead(id: string) {
    try {
      await api.put(`/notifications/${id}/read`);
      await load(true);
    } catch {}
  }

  async function markUnread(id: string) {
    try {
      await api.put(`/notifications/${id}/unread`);
      await load(true);
    } catch {}
  }

  async function markAllRead() {
    try {
      await api.put('/notifications/read-all', {}, { params: typeFilter ? { type: typeFilter } : {} });
      await load(true);
    } catch {}
  }

  function confirmDeleteRead() {
    Alert.alert('Delete Read Notifications', 'Delete all read notifications?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete('/notifications/read');
            await load(true);
          } catch {}
        },
      },
    ]);
  }

  function confirmDeleteAll() {
    Alert.alert('Delete All Notifications', 'Delete ALL notifications? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete All',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete('/notifications/all');
            await load(true);
          } catch {}
        },
      },
    ]);
  }

  const enriched = useMemo(
    () =>
      data.map((n) => ({
        ...n,
        _priority: derivePriority(n),
        _actionRequired: isActionRequired(n),
      })),
    [data],
  );

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return enriched.filter((n) => {
      if (filter === 'unread' && n.isRead) return false;
      if (filter === 'read' && !n.isRead) return false;
      if (filter === 'action_required' && (!n._actionRequired || n.isRead)) return false;
      if (filter === 'urgent' && n._priority !== 'CRITICAL' && n._priority !== 'HIGH') return false;
      if (priorityFilter && n._priority !== priorityFilter) return false;
      if (q) {
        const hay = `${n.title || ''} ${n.message || ''} ${n.category || ''} ${n.type || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enriched, filter, priorityFilter, searchTerm]);

  const unreadInPage = enriched.filter((n) => !n.isRead).length;
  const actionRequiredCount = enriched.filter((n) => n._actionRequired && !n.isRead).length;
  const urgentCount = enriched.filter(
    (n) => (n._priority === 'CRITICAL' || n._priority === 'HIGH') && !n.isRead,
  ).length;

  async function handleOpen(n: PortalNotification) {
    if (!n.isRead) await markRead(n.id);
    const target = getNotificationTarget(n, user?.role);
    if (!target) return;
    if (target.screen === 'OrderDetail') {
      navigation.navigate('OrderDetail', target.params);
    } else if (target.screen === 'Invoices') {
      navigation.navigate('InvoicesTab');
    } else if (target.screen === 'Orders') {
      navigation.navigate('OrdersTab');
    } else if (target.screen === 'SupplierPortal') {
      navigation.navigate('SupplierPortal', target.params);
    } else if (target.screen === 'DriverDeliveries') {
      navigation.navigate('DriverDeliveriesTab');
    }
  }

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={() => load(true)}>
      {navigation.canGoBack() && (
        <SecondaryButton
          title="← Back"
          onPress={() => navigation.goBack()}
          style={{ alignSelf: 'flex-start' }}
        />
      )}
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Text style={[styles.title, isCompact && { fontSize: 19.5 }]}>🔔 Notification Center</Text>
          {totalUnread > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadBadgeText}>{totalUnread} unread</Text>
            </View>
          )}
        </View>
        <Text style={styles.sub}>
          {data.length} shown · {totalUnread} total unread · {actionRequiredCount} requiring action
        </Text>

        <View style={styles.actionRow}>
          {totalUnread > 0 && (
            <SecondaryButton
              title={`✓ Mark ${typeFilter ? 'filtered' : 'all'} read`}
              onPress={markAllRead}
              borderColor={colors.green}
              textColor={colors.green}
            />
          )}
          {data.length > 0 && (
            <>
              <SecondaryButton
                title="🗑️ Delete read"
                onPress={confirmDeleteRead}
                borderColor={colors.amber}
                textColor={colors.amber}
              />
              <SecondaryButton
                title="🗑️ Delete all"
                onPress={confirmDeleteAll}
                borderColor={colors.red}
                textColor={colors.red}
              />
            </>
          )}
        </View>
      </View>

      {/* KPI Summary */}
      <ResponsiveGrid columns={kpiColumns} gap={10}>
        <StatCard label="Unread" value={totalUnread} color="#ef4444" emoji="📬" />
        <StatCard label="Action Required" value={actionRequiredCount} color="#f59e0b" emoji="⚡" />
        <StatCard label="Critical / High" value={urgentCount} color="#ec4899" emoji="🚨" />
        <StatCard
          label="Read (Loaded)"
          value={data.length - unreadInPage}
          color="#10b981"
          emoji="✅"
        />
      </ResponsiveGrid>

      {/* Filters & Search */}
      <Card style={{ gap: 12 }}>
        <View style={styles.filterPills}>
          {(
            [
              { id: 'all', label: `All (${data.length})` },
              { id: 'unread', label: `Unread (${unreadInPage})` },
              { id: 'action_required', label: `Action (${actionRequiredCount})` },
              { id: 'urgent', label: 'Critical & High' },
              { id: 'read', label: 'Read' },
            ] as { id: ViewFilter; label: string }[]
          ).map((f) => {
            const active = filter === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                onPress={() => setFilter(f.id)}
                style={[
                  styles.chip,
                  active && { borderColor: colors.indigo, backgroundColor: colors.indigoDim },
                ]}
              >
                <Text style={[styles.chipText, active && { color: colors.indigoSoft }]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <SelectField
          label="Priority Filter"
          value={priorityFilter}
          options={[
            { label: 'All Priorities', value: '' },
            { label: 'CRITICAL', value: 'CRITICAL' },
            { label: 'HIGH', value: 'HIGH' },
            { label: 'MEDIUM', value: 'MEDIUM' },
            { label: 'LOW', value: 'LOW' },
          ]}
          onChange={(v) => {
            setPriorityFilter(v);
            setPage(1);
          }}
        />

        <TextInput
          value={searchTerm}
          onChangeText={setSearchTerm}
          placeholder="Search title, reference, message..."
          placeholderTextColor={colors.text3}
          style={styles.searchInput}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <TouchableOpacity
              onPress={() => {
                setTypeFilter('');
                setPage(1);
              }}
              style={[
                styles.chip,
                !typeFilter && { borderColor: colors.indigo, backgroundColor: colors.indigoDim },
              ]}
            >
              <Text style={[styles.chipText, !typeFilter && { color: colors.indigoSoft }]}>
                All ({Object.values(countByType).reduce((a, b) => a + b, 0)})
              </Text>
            </TouchableOpacity>
            {Object.entries(countByType).map(([type, count]) => {
              const cfg = NOTIF_TYPE_CONFIG[type] || NOTIF_TYPE_CONFIG.GENERAL;
              const active = typeFilter === type;
              return (
                <TouchableOpacity
                  key={type}
                  onPress={() => {
                    setTypeFilter(type);
                    setPage(1);
                  }}
                  style={[
                    styles.chip,
                    active && { borderColor: cfg.color, backgroundColor: cfg.bg },
                  ]}
                >
                  <Text style={[styles.chipText, active && { color: cfg.color }]}>
                    {cfg.icon} {type} ({count})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </Card>

      {/* Notifications List */}
      {loading ? (
        <LoadingCard text="Loading notifications..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          emoji="🔔"
          title="All caught up!"
          subtitle="No notifications match the selected filters."
        />
      ) : (
        <View style={{ gap: 10 }}>
          {filtered.map((n) => {
            const cfg = NOTIF_TYPE_CONFIG[n.type] || NOTIF_TYPE_CONFIG.GENERAL;
            const pStyle = PRIORITY_STYLE[n._priority] || PRIORITY_STYLE.MEDIUM;
            const outcome = getNotificationOutcomeBadge(n);
            const target = getNotificationTarget(n, user?.role);

            return (
              <TouchableOpacity
                key={n.id}
                activeOpacity={0.8}
                onPress={() => handleOpen(n)}
                style={[
                  styles.notifCard,
                  !n.isRead && {
                    backgroundColor: 'rgba(99,102,241,0.09)',
                    borderColor:
                      n._priority === 'CRITICAL'
                        ? 'rgba(239,68,68,0.45)'
                        : 'rgba(99,102,241,0.38)',
                  },
                ]}
              >
                <View style={styles.notifTop}>
                  <View
                    style={[
                      styles.iconBox,
                      { backgroundColor: cfg.bg, borderColor: `${cfg.color}44` },
                    ]}
                  >
                    <Text style={{ fontSize: 18 }}>{cfg.icon}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      {!n.isRead && <View style={styles.unreadDot} />}
                      <Text
                        style={[
                          styles.notifTitle,
                          { fontWeight: n.isRead ? '600' : '800' },
                        ]}
                      >
                        {n.title}
                      </Text>
                    </View>
                    <View style={styles.badgeWrap}>
                      <View style={[styles.miniBadge, { backgroundColor: pStyle.bg }]}>
                        <Text style={[styles.miniBadgeText, { color: pStyle.color }]}>
                          {pStyle.label}
                        </Text>
                      </View>
                      {n._actionRequired && !n.isRead && (
                        <View style={[styles.miniBadge, { backgroundColor: colors.amberDim }]}>
                          <Text style={[styles.miniBadgeText, { color: colors.amber }]}>
                            ACTION REQUIRED
                          </Text>
                        </View>
                      )}
                      {outcome && (
                        <View style={[styles.miniBadge, { backgroundColor: outcome.bg }]}>
                          <Text style={[styles.miniBadgeText, { color: outcome.color }]}>
                            {outcome.label}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>

                <Text style={styles.notifBody}>{n.message}</Text>

                <View style={styles.notifFooter}>
                  <Text style={styles.timeText}>{timeAgo(n.createdAt)}</Text>
                  <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                    <TouchableOpacity
                      onPress={() => (n.isRead ? markUnread(n.id) : markRead(n.id))}
                      style={styles.readToggleBtn}
                    >
                      <Text style={styles.readToggleText}>
                        {n.isRead ? 'Mark Unread' : 'Mark Read'}
                      </Text>
                    </TouchableOpacity>
                    {target && (
                      <Text style={{ color: colors.green, fontSize: 12, fontWeight: '700' }}>
                        Open →
                      </Text>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {totalPages > 1 && (
        <View style={styles.pagination}>
          <SecondaryButton
            title="← Prev"
            onPress={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
          />
          <Text style={styles.pageText}>
            Page {page} of {totalPages}
          </Text>
          <SecondaryButton
            title="Next →"
            onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
          />
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bgBase },
  content: { padding: 16, paddingBottom: 36, gap: 14 },
  header: { gap: 6 },
  title: { color: colors.text1, fontSize: 22, fontWeight: '800' },
  unreadBadge: {
    backgroundColor: colors.red,
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  unreadBadgeText: { color: colors.white, fontSize: 11.5, fontWeight: '800' },
  sub: { color: colors.text2, fontSize: 13 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  filterPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border2,
  },
  chipText: { color: colors.text2, fontSize: 12, fontWeight: '700' },
  searchInput: {
    backgroundColor: colors.bgCard2,
    borderWidth: 1,
    borderColor: colors.border2,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: colors.text1,
    fontSize: 13.5,
  },
  notifCard: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  notifTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.indigo },
  notifTitle: { color: colors.text1, fontSize: 14.5, flex: 1 },
  badgeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 5 },
  miniBadge: { borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2 },
  miniBadgeText: { fontSize: 10, fontWeight: '800' },
  notifBody: { color: colors.text2, fontSize: 13, lineHeight: 19 },
  notifFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  timeText: { color: colors.text3, fontSize: 11.5 },
  readToggleBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border2,
  },
  readToggleText: { color: colors.text2, fontSize: 11, fontWeight: '700' },
  pagination: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12 },
  pageText: { color: colors.text2, fontSize: 13 },
});

