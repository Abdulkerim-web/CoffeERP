import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useResponsive } from '../hooks/useResponsive';
import { getActiveServerOrigin } from '../services/api';
import { useAuthStore } from '../store/authStore';
import { colors } from '../theme/tokens';
import { getInitials } from '../utils/formatters';
import ServerConfigModal from './ServerConfigModal';

export interface PortalMenuItem {
  key: string;
  label: string;
  icon: string;
  badgeCount?: number;
  accentColor?: string;
}

export interface PortalMenuSection {
  title: string;
  items: PortalMenuItem[];
}

interface PortalShellContextValue {
  isWide: boolean;
  menuOpen: boolean;
  toggleMenu: () => void;
  closeMenu: () => void;
  activeKey: string;
  setActiveKey: (key: string) => void;
  openServerModal: () => void;
}

const PortalShellContext = createContext<PortalShellContextValue | null>(null);

export function usePortalShell(): PortalShellContextValue {
  const ctx = useContext(PortalShellContext);
  if (!ctx) {
    return {
      isWide: false,
      menuOpen: false,
      toggleMenu: () => {},
      closeMenu: () => {},
      activeKey: '',
      setActiveKey: () => {},
      openServerModal: () => {},
    };
  }
  return ctx;
}

interface PortalShellProps {
  portalLabel: string;
  accentColor?: string;
  sections: PortalMenuSection[];
  activeKey: string;
  onSelectItem: (key: string) => void;
  children: React.ReactNode;
}

function DrawerContent({
  portalLabel,
  accentColor,
  sections,
  activeKey,
  onSelectItem,
  onClose,
  onOpenServer,
  showCloseButton,
}: {
  portalLabel: string;
  accentColor: string;
  sections: PortalMenuSection[];
  activeKey: string;
  onSelectItem: (key: string) => void;
  onClose: () => void;
  onOpenServer: () => void;
  showCloseButton: boolean;
}) {
  const { user, logout } = useAuthStore();
  const [serverOrigin, setServerOrigin] = useState(getActiveServerOrigin());

  useEffect(() => {
    setServerOrigin(getActiveServerOrigin());
  }, [activeKey]);

  return (
    <SafeAreaView edges={['top', 'bottom', 'left']} style={styles.drawerSafe}>
      {/* Brand header */}
      <View style={styles.drawerHeader}>
        <View style={styles.brandRow}>
          <View style={[styles.brandIcon, { backgroundColor: accentColor }]}>
            <Text style={{ fontSize: 18 }}>☕</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.brandTitle} numberOfLines={1}>
                CoffeeERP
              </Text>
              <View style={styles.proBadge}>
                <Text style={styles.proBadgeText}>PRO</Text>
              </View>
            </View>
            <Text style={styles.portalSubtitle} numberOfLines={1}>
              {portalLabel}
            </Text>
          </View>
        </View>

        {showCloseButton ? (
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeDrawerBtn}
            accessibilityRole="button"
            accessibilityLabel="Close navigation menu"
            hitSlop={8}
          >
            <Text style={styles.closeDrawerText}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Main navigation sections */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.navScroll}
        showsVerticalScrollIndicator={false}
      >
        {sections.map((section) => (
          <View key={section.title} style={styles.sectionBlock}>
            <Text style={styles.sectionLabel}>{section.title}</Text>
            <View style={{ gap: 4 }}>
              {section.items.map((item) => {
                const isActive = activeKey === item.key;
                const itemAccent = item.accentColor || accentColor;
                return (
                  <TouchableOpacity
                    key={item.key}
                    onPress={() => {
                      onSelectItem(item.key);
                      if (showCloseButton) onClose();
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isActive }}
                    style={[
                      styles.navItem,
                      isActive && {
                        backgroundColor: 'rgba(255,255,255,0.06)',
                        borderColor: itemAccent,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.activeBar,
                        { backgroundColor: isActive ? itemAccent : 'transparent' },
                      ]}
                    />
                    <Text style={styles.navIcon}>{item.icon}</Text>
                    <Text
                      style={[
                        styles.navLabel,
                        isActive && { color: colors.text1, fontWeight: '800' },
                      ]}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                    {(item.badgeCount ?? 0) > 0 && (
                      <View style={styles.navBadge}>
                        <Text style={styles.navBadgeText}>
                          {(item.badgeCount ?? 0) > 99 ? '99+' : item.badgeCount}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ))}

        {/* Utilities / Others */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionLabel}>CONNECTION &amp; OTHERS</Text>
          <TouchableOpacity
            onPress={() => {
              if (showCloseButton) onClose();
              onOpenServer();
            }}
            style={styles.utilBtn}
            accessibilityRole="button"
            accessibilityLabel="Configure Backend API Server"
          >
            <Text style={styles.navIcon}>⚙️</Text>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.utilTitle}>API Server</Text>
              <Text style={styles.utilSub} numberOfLines={1}>
                {serverOrigin}
              </Text>
            </View>
            <Text style={{ color: colors.indigoSoft, fontSize: 12, fontWeight: '700' }}>Edit</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Account Footer */}
      <View style={styles.drawerFooter}>
        <View style={styles.userCard}>
          <View style={[styles.userAvatar, { backgroundColor: accentColor }]}>
            <Text style={styles.userAvatarText}>{getInitials(user?.name)}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.userName} numberOfLines={1}>
              {user?.name || 'Portal User'}
            </Text>
            <Text style={styles.userEmail} numberOfLines={1}>
              {user?.email || user?.role?.replace(/_/g, ' ') || ''}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => {
            if (showCloseButton) onClose();
            logout();
          }}
          style={styles.logoutBtn}
          accessibilityRole="button"
          accessibilityLabel="Sign Out"
        >
          <Text style={styles.logoutText}>⇤  Sign Out</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

export default function PortalShell({
  portalLabel,
  accentColor = colors.portalAccent,
  sections,
  activeKey,
  onSelectItem,
  children,
}: PortalShellProps) {
  const { isWide, drawerWidth } = useResponsive();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [internalActiveKey, setInternalActiveKey] = useState(activeKey);
  const slideAnim = useRef(new Animated.Value(-drawerWidth)).current;

  useEffect(() => {
    setInternalActiveKey(activeKey);
  }, [activeKey]);

  useEffect(() => {
    if (isWide) {
      setDrawerOpen(false);
    }
  }, [isWide]);

  function openMobileDrawer() {
    slideAnim.setValue(-drawerWidth);
    setDrawerOpen(true);
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 210,
      useNativeDriver: true,
    }).start();
  }

  function closeMobileDrawer() {
    Animated.timing(slideAnim, {
      toValue: -drawerWidth,
      duration: 180,
      useNativeDriver: true,
    }).start(() => setDrawerOpen(false));
  }

  function toggleMenu() {
    if (isWide) {
      setSidebarExpanded((prev) => !prev);
      return;
    }
    if (drawerOpen) closeMobileDrawer();
    else openMobileDrawer();
  }

  const effectiveActiveKey = internalActiveKey || activeKey;

  return (
    <PortalShellContext.Provider
      value={{
        isWide,
        menuOpen: isWide ? sidebarExpanded : drawerOpen,
        toggleMenu,
        closeMenu: closeMobileDrawer,
        activeKey: effectiveActiveKey,
        setActiveKey: setInternalActiveKey,
        openServerModal: () => setServerModalOpen(true),
      }}
    >
      <View style={styles.root}>
        {/* Persistent collapsible sidebar on wide tablets / landscape */}
        {isWide && sidebarExpanded && (
          <View style={[styles.wideSidebar, { width: drawerWidth }]}>
            <DrawerContent
              portalLabel={portalLabel}
              accentColor={accentColor}
              sections={sections}
              activeKey={effectiveActiveKey}
              onSelectItem={onSelectItem}
              onClose={() => setSidebarExpanded(false)}
              onOpenServer={() => setServerModalOpen(true)}
              showCloseButton={false}
            />
          </View>
        )}

        {/* Active screen stack */}
        <View style={styles.mainPane}>{children}</View>

        {/* Slide-over modal toggle drawer for phones & portrait tablets */}
        <Modal
          visible={!isWide && drawerOpen}
          transparent
          animationType="none"
          onRequestClose={closeMobileDrawer}
        >
          <View style={styles.drawerOverlayWrap}>
            <Pressable
              style={[StyleSheet.absoluteFill, styles.drawerBackdrop]}
              onPress={closeMobileDrawer}
            />
            <Animated.View
              style={[
                styles.mobileDrawer,
                {
                  width: drawerWidth,
                  transform: [{ translateX: slideAnim }],
                },
              ]}
            >
              <DrawerContent
                portalLabel={portalLabel}
                accentColor={accentColor}
                sections={sections}
                activeKey={effectiveActiveKey}
                onSelectItem={onSelectItem}
                onClose={closeMobileDrawer}
                onOpenServer={() => setServerModalOpen(true)}
                showCloseButton
              />
            </Animated.View>
          </View>
        </Modal>

        <ServerConfigModal
          visible={serverModalOpen}
          onClose={() => setServerModalOpen(false)}
        />
      </View>
    </PortalShellContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', backgroundColor: colors.bgBase },
  mainPane: { flex: 1, minWidth: 0, backgroundColor: colors.bgBase },
  wideSidebar: {
    borderRightWidth: 1,
    borderRightColor: colors.border,
    backgroundColor: colors.bgSurface,
  },
  drawerOverlayWrap: { flex: 1, flexDirection: 'row' },
  drawerBackdrop: {
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  mobileDrawer: {
    height: '100%',
    backgroundColor: colors.bgSurface,
    borderRightWidth: 1,
    borderRightColor: colors.border2,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 16,
  },
  drawerSafe: { flex: 1, backgroundColor: colors.bgSurface },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  brandIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: { color: colors.text1, fontSize: 16.5, fontWeight: '900' },
  proBadge: {
    backgroundColor: colors.brand,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 99,
  },
  proBadgeText: { color: colors.white, fontSize: 9.5, fontWeight: '800', letterSpacing: 0.5 },
  portalSubtitle: { color: colors.text2, fontSize: 11.5, marginTop: 2 },
  closeDrawerBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.bgCard2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeDrawerText: { color: colors.text2, fontSize: 16, fontWeight: '700' },
  navScroll: { padding: 12, gap: 16 },
  sectionBlock: { gap: 6 },
  sectionLabel: {
    color: colors.text3,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    paddingHorizontal: 8,
    marginBottom: 2,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'transparent',
    minHeight: 44,
  },
  activeBar: {
    width: 3.5,
    height: 20,
    borderRadius: 4,
  },
  navIcon: { fontSize: 17 },
  navLabel: {
    flex: 1,
    minWidth: 0,
    color: colors.text2,
    fontSize: 14,
    fontWeight: '600',
  },
  navBadge: {
    backgroundColor: colors.red,
    borderRadius: 99,
    minWidth: 22,
    height: 20,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBadgeText: { color: colors.white, fontSize: 10.5, fontWeight: '800' },
  utilBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgCard2,
  },
  utilTitle: { color: colors.text1, fontSize: 13, fontWeight: '700' },
  utilSub: { color: colors.text3, fontSize: 11, marginTop: 1 },
  drawerFooter: {
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 10,
    backgroundColor: colors.bgSurface,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 10,
    backgroundColor: colors.bgCard2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  userAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: { color: colors.white, fontSize: 13, fontWeight: '800' },
  userName: { color: colors.text1, fontSize: 13.5, fontWeight: '700' },
  userEmail: { color: colors.text2, fontSize: 11.5, marginTop: 1 },
  logoutBtn: {
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.redBorder,
    backgroundColor: colors.redDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: { color: colors.redSoft, fontSize: 13.5, fontWeight: '800' },
});
