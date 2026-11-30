import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useResponsive } from '../hooks/useResponsive';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { colors } from '../theme/tokens';
import { PortalNotification } from '../types';
import { formatDateTime, getGreeting, getInitials } from '../utils/formatters';
import {
  getNotificationOutcomeBadge,
  getNotificationTarget,
  NOTIF_TYPE_CONFIG,
} from '../utils/notificationNav';
import { usePortalShell } from './PortalShell';
import { PortalModal } from './UI';

interface PortalHeaderProps {
  title: string;
  badgeLabel: string;
  badgeColor?: string;
  showCustomerBanner?: boolean;
  showBackButton?: boolean;
  onOpenNotifications?: () => void;
}

function getDateSubtitle(): string {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const now = new Date();
  return `${days[now.getDay()]}, ${months[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()} · ${getGreeting()} 👋`;
}

export default function PortalHeader({
  title,
  badgeLabel,
  badgeColor = colors.brand,
  showCustomerBanner = false,
  showBackButton = false,
  onOpenNotifications,
}: PortalHeaderProps) {
  const navigation = useNavigation<any>();
  const { isCompact, isTablet } = useResponsive();
  const { toggleMenu, menuOpen } = usePortalShell();
  const { user, unreadCount, setUnreadCount, refreshUnreadCount, logout } = useAuthStore();
  const [notifOpen, setNotifOpen] = useState(false);
  const [recentNotifs, setRecentNotifs] = useState<PortalNotification[]>([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);

  async function openNotifModal() {
    setNotifOpen(true);
    setLoadingNotifs(true);
    try {
      const r = await api.get('/notifications', { params: { limit: 8 } });
      const list: PortalNotification[] = Array.isArray(r.data?.data)
        ? r.data.data
        : r.data?.data?.data ?? [];
      setRecentNotifs(list);
      const unreadInList = list.filter((n) => !n.isRead).length;
      if (unreadInList > unreadCount) setUnreadCount(unreadInList);
    } catch {
      setRecentNotifs([]);
    } finally {
      setLoadingNotifs(false);
    }
  }

  async function markAllNotifsRead() {
    try {
      await api.put('/notifications/read-all');
      setRecentNotifs((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {}
  }

  function goToNotificationsCenter() {
    setNotifOpen(false);
    if (onOpenNotifications) {
      onOpenNotifications();
      return;
    }
    navigation.navigate('NotificationsTab');
  }

  async function handleNotifPress(n: PortalNotification) {
    if (!n.isRead) {
      try {
        await api.put(`/notifications/${n.id}/read`);
        setRecentNotifs((prev) =>
          prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item)),
        );
        refreshUnreadCount();
      } catch {}
    }
    setNotifOpen(false);
    const target = getNotificationTarget(n, user?.role);
    if (!target) {
      goToNotificationsCenter();
      return;
    }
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
    <SafeAreaView edges={['top']} style={styles.safeTop}>
      <View style={[styles.bar, isTablet && { paddingHorizontal: 20 }]}>
        <View style={styles.left}>
          <TouchableOpacity
            onPress={toggleMenu}
            style={[styles.menuBtn, menuOpen && styles.menuBtnActive]}
            accessibilityRole="button"
            accessibilityLabel="Toggle navigation menu"
            hitSlop={6}
          >
            <Text style={styles.menuBtnText}>☰</Text>
          </TouchableOpacity>

          {showBackButton && navigation.canGoBack() ? (
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.backBtn}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={6}
            >
              <Text style={styles.backBtnText}>←</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.logoIcon}>
              <Text style={{ fontSize: 15 }}>☕</Text>
            </View>
          )}

          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text
                style={[styles.brand, isCompact && { fontSize: 13.5 }]}
                numberOfLines={1}
              >
                {title}
              </Text>
              {!isCompact && (
                <View style={[styles.badge, { backgroundColor: badgeColor }]}>
                  <Text style={styles.badgeText}>{badgeLabel}</Text>
                </View>
              )}
            </View>
            <Text style={styles.userSub} numberOfLines={1}>
              {getDateSubtitle()}
            </Text>
          </View>
        </View>

        <View style={styles.right}>
          <TouchableOpacity
            onPress={openNotifModal}
            style={styles.bellBtn}
            accessibilityLabel="Notifications"
          >
            <Text style={{ fontSize: 16 }}>🔔</Text>
            {unreadCount > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {unreadCount > 99 ? '99+' : unreadCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={toggleMenu}
            style={styles.avatar}
            accessibilityLabel="Open menu and account"
          >
            <Text style={styles.avatarText}>{getInitials(user?.name)}</Text>
          </TouchableOpacity>

          {!isCompact && (
            <TouchableOpacity onPress={logout} style={styles.logoutBtn} hitSlop={8}>
              <Text style={styles.logoutText}>Logout</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {showCustomerBanner && (
        <View style={styles.customerStrip}>
          <Text style={styles.customerStripText} numberOfLines={1}>
            CoffeeERP · Customer Ordering Portal · {user?.name}
          </Text>
        </View>
      )}

      <PortalModal
        visible={notifOpen}
        onClose={() => setNotifOpen(false)}
        title={`Notifications (${unreadCount} unread)`}
        icon="🔔"
      >
        <View style={styles.modalActions}>
          {unreadCount > 0 && (
            <TouchableOpacity onPress={markAllNotifsRead}>
              <Text style={styles.markAllText}>Mark all read</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={goToNotificationsCenter}>
            <Text style={styles.viewAllText}>View all →</Text>
          </TouchableOpacity>
        </View>

        {loadingNotifs ? (
          <View style={{ paddingVertical: 24, alignItems: 'center' }}>
            <ActivityIndicator color={colors.indigoLight} />
          </View>
        ) : recentNotifs.length === 0 ? (
          <Text style={styles.emptyNotif}>No recent notifications</Text>
        ) : (
          <ScrollView style={{ maxHeight: 360 }}>
            <View style={{ gap: 8 }}>
              {recentNotifs.map((n) => {
                const cfg = NOTIF_TYPE_CONFIG[n.type] || NOTIF_TYPE_CONFIG.GENERAL;
                const outcome = getNotificationOutcomeBadge(n);
                return (
                  <TouchableOpacity
                    key={n.id}
                    onPress={() => handleNotifPress(n)}
                    style={[
                      styles.notifRow,
                      !n.isRead && {
                        backgroundColor: 'rgba(99,102,241,0.12)',
                        borderColor: 'rgba(99,102,241,0.34)',
                      },
                    ]}
                  >
                    <View style={styles.notifTop}>
                      <Text>{cfg.icon}</Text>
                      {!n.isRead && <View style={styles.unreadDot} />}
                      <Text
                        style={[styles.notifTitle, { fontWeight: n.isRead ? '600' : '800' }]}
                        numberOfLines={1}
                      >
                        {n.title}
                      </Text>
                      {outcome && (
                        <View style={[styles.outcomeBadge, { backgroundColor: outcome.bg }]}>
                          <Text style={[styles.outcomeText, { color: outcome.color }]}>
                            {outcome.label}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.notifMsg} numberOfLines={2}>
                      {n.message}
                    </Text>
                    {n.createdAt ? (
                      <Text style={styles.notifDate}>{formatDateTime(n.createdAt)}</Text>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        )}
      </PortalModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeTop: {
    backgroundColor: colors.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  bar: {
    minHeight: 54,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  left: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  menuBtn: {
    width: 38,
    height: 38,
    borderRadius: 9,
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.border2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBtnActive: {
    borderColor: colors.portalAccent,
    backgroundColor: colors.portalAccentDim,
  },
  menuBtnText: { color: colors.text1, fontSize: 18, fontWeight: '700' },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: colors.bgCard2,
    borderWidth: 1,
    borderColor: colors.border2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnText: { color: colors.portalAccentSoft, fontSize: 17, fontWeight: '800' },
  logoIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: { color: colors.text1, fontSize: 14.5, fontWeight: '800', flexShrink: 1 },
  badge: { paddingHorizontal: 7, paddingVertical: 1.5, borderRadius: 99 },
  badgeText: { color: colors.white, fontSize: 9.5, fontWeight: '800', letterSpacing: 0.5 },
  userSub: { color: colors.text2, fontSize: 11, marginTop: 1 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  bellBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 99,
    backgroundColor: colors.red,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: { color: colors.white, fontSize: 9, fontWeight: '800' },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.white, fontSize: 11, fontWeight: '800' },
  logoutBtn: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: colors.redBorder,
    backgroundColor: colors.redDim,
  },
  logoutText: { color: colors.redSoft, fontSize: 11.5, fontWeight: '700' },
  customerStrip: {
    backgroundColor: '#4c2814',
    paddingVertical: 4,
    paddingHorizontal: 12,
  },
  customerStripText: {
    color: '#fdf0e0',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  markAllText: { color: colors.green, fontSize: 12.5, fontWeight: '700' },
  viewAllText: { color: colors.indigoSoft, fontSize: 12.5, fontWeight: '700' },
  emptyNotif: {
    color: colors.text2,
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 24,
  },
  notifRow: {
    padding: 10,
    borderRadius: 8,
    backgroundColor: colors.bgCard2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  notifTop: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  unreadDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.indigo },
  notifTitle: { color: colors.text1, fontSize: 12.5, flex: 1 },
  outcomeBadge: { borderRadius: 10, paddingHorizontal: 6, paddingVertical: 1.5 },
  outcomeText: { fontSize: 9.5, fontWeight: '800' },
  notifMsg: { color: colors.text2, fontSize: 11.5, lineHeight: 16.5 },
  notifDate: { color: colors.text3, fontSize: 10, marginTop: 4 },
});
