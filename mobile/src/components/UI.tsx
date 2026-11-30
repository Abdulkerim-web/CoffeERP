import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsive } from '../hooks/useResponsive';
import { colors, radius, spacing } from '../theme/tokens';

const STATUS_STYLES: Record<string, { bg: string; color: string; border: string }> = {
  DRAFT:               { bg: 'rgba(148,163,184,0.14)', color: '#cbd5e1', border: 'rgba(148,163,184,0.28)' },
  PENDING_APPROVAL:    { bg: 'rgba(245,158,11,0.16)',  color: '#fbbf24', border: 'rgba(245,158,11,0.35)' },
  PENDING:             { bg: 'rgba(245,158,11,0.16)',  color: '#fbbf24', border: 'rgba(245,158,11,0.35)' },
  APPROVED:            { bg: 'rgba(59,130,246,0.16)',  color: '#93c5fd', border: 'rgba(59,130,246,0.35)' },
  CONFIRMED:           { bg: 'rgba(16,185,129,0.18)',  color: '#34d399', border: 'rgba(16,185,129,0.38)' },
  RESERVED:            { bg: 'rgba(139,92,246,0.18)',  color: '#c4b5fd', border: 'rgba(139,92,246,0.38)' },
  IN_PRODUCTION:       { bg: 'rgba(249,115,22,0.18)',  color: '#fdba74', border: 'rgba(249,115,22,0.38)' },
  PACKED:              { bg: 'rgba(20,184,166,0.18)',  color: '#5eead4', border: 'rgba(20,184,166,0.38)' },
  PARTIALLY_FULFILLED: { bg: 'rgba(234,179,8,0.16)',   color: '#fde047', border: 'rgba(234,179,8,0.35)' },
  ASSIGNED:            { bg: 'rgba(99,102,241,0.18)',  color: '#a5b4fc', border: 'rgba(99,102,241,0.38)' },
  OUT_FOR_DELIVERY:    { bg: 'rgba(6,182,212,0.18)',   color: '#67e8f9', border: 'rgba(6,182,212,0.38)' },
  DELIVERED:           { bg: 'rgba(16,185,129,0.18)',  color: '#6ee7b7', border: 'rgba(16,185,129,0.4)' },
  FULFILLED:           { bg: 'rgba(16,185,129,0.2)',   color: '#34d399', border: 'rgba(16,185,129,0.42)' },
  ACCEPTED:            { bg: 'rgba(16,185,129,0.18)',  color: '#34d399', border: 'rgba(16,185,129,0.4)' },
  SUPPLIER_CONFIRMED:  { bg: 'rgba(16,185,129,0.18)',  color: '#34d399', border: 'rgba(16,185,129,0.4)' },
  PAID:                { bg: 'rgba(34,197,94,0.2)',    color: '#86efac', border: 'rgba(34,197,94,0.42)' },
  POSTED:              { bg: 'rgba(16,185,129,0.18)',  color: '#6ee7b7', border: 'rgba(16,185,129,0.4)' },
  PARTIAL:             { bg: 'rgba(245,158,11,0.16)',  color: '#fbbf24', border: 'rgba(245,158,11,0.38)' },
  COUNTERPROPOSED:     { bg: 'rgba(139,92,246,0.18)',  color: '#c4b5fd', border: 'rgba(139,92,246,0.38)' },
  RESOLVED:            { bg: 'rgba(59,130,246,0.16)',  color: '#93c5fd', border: 'rgba(59,130,246,0.35)' },
  UNPAID:              { bg: 'rgba(239,68,68,0.16)',   color: '#fca5a5', border: 'rgba(239,68,68,0.38)' },
  DISPUTED:            { bg: 'rgba(239,68,68,0.18)',   color: '#f87171', border: 'rgba(239,68,68,0.4)' },
  PROBLEM_REPORTED:    { bg: 'rgba(239,68,68,0.18)',   color: '#fca5a5', border: 'rgba(239,68,68,0.4)' },
  FAILED:              { bg: 'rgba(244,63,94,0.18)',   color: '#fda4af', border: 'rgba(244,63,94,0.4)' },
  REJECTED:            { bg: 'rgba(239,68,68,0.18)',   color: '#fca5a5', border: 'rgba(239,68,68,0.38)' },
  CANCELLED:           { bg: 'rgba(148,163,184,0.14)', color: '#94a3b8', border: 'rgba(148,163,184,0.28)' },
};

export function StatusPill({ status, customColor }: { status: string; customColor?: { bg: string; color: string; border?: string } }) {
  const st = customColor ?? STATUS_STYLES[status] ?? {
    bg: 'rgba(148,163,184,0.14)',
    color: '#cbd5e1',
    border: 'rgba(148,163,184,0.28)',
  };
  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: st.bg,
          borderColor: st.border ?? 'rgba(255,255,255,0.12)',
        },
      ]}
    >
      <Text style={[styles.pillText, { color: st.color }]}>
        {(status || 'UNKNOWN').replace(/_/g, ' ')}
      </Text>
    </View>
  );
}

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SubPanel({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
}) {
  return <View style={[styles.subPanel, style]}>{children}</View>;
}

export function StatCard({
  label,
  value,
  color,
  emoji,
  style,
}: {
  label: string;
  value: string | number;
  color: string;
  emoji: string;
  style?: ViewStyle;
}) {
  return (
    <View style={[styles.statCard, { borderLeftColor: color }, style]}>
      <Text style={styles.statEmoji}>{emoji}</Text>
      <Text style={[styles.statValue, { color }]} numberOfLines={2} adjustsFontSizeToFit>
        {String(value)}
      </Text>
      <Text style={styles.statLabel} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

export function ResponsiveGrid({
  columns,
  gap = 10,
  children,
  style,
}: {
  columns: number;
  gap?: number;
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const safeCols = Math.max(1, columns);
  const pct = `${100 / safeCols}%` as const;
  const items = React.Children.toArray(children).filter(Boolean);

  return (
    <View
      style={[
        {
          flexDirection: 'row',
          flexWrap: 'wrap',
          marginHorizontal: -(gap / 2),
          marginBottom: -gap,
        },
        style,
      ]}
    >
      {items.map((child, idx) => (
        <View
          key={idx}
          style={{
            width: pct,
            paddingHorizontal: gap / 2,
            marginBottom: gap,
          }}
        >
          {child}
        </View>
      ))}
    </View>
  );
}

export function ScreenContainer({
  children,
  refreshing,
  onRefresh,
  keyboardAware = false,
  maxWidth,
  contentStyle,
}: {
  children: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  keyboardAware?: boolean;
  maxWidth?: number;
  contentStyle?: ViewStyle;
}) {
  const { horizontalPadding, contentMaxWidth } = useResponsive();
  const insets = useSafeAreaInsets();
  const limit = maxWidth ?? contentMaxWidth;

  const scroll = (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bgBase }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: horizontalPadding,
        paddingTop: 14,
        paddingBottom: Math.max(28, insets.bottom + 24),
        alignItems: 'center',
      }}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={Boolean(refreshing)}
            onRefresh={onRefresh}
            tintColor={colors.portalAccent}
          />
        ) : undefined
      }
    >
      <View style={[{ width: '100%', maxWidth: limit, gap: 14 }, contentStyle]}>{children}</View>
    </ScrollView>
  );

  if (!keyboardAware) return scroll;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bgBase }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {scroll}
    </KeyboardAvoidingView>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading,
  disabled,
  color = colors.portalAccentDeep,
  style,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  color?: string;
  style?: ViewStyle;
}) {
  const isDisabled = Boolean(disabled || loading);
  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={[
        styles.primaryBtn,
        { backgroundColor: color, opacity: isDisabled ? 0.55 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.white} />
      ) : (
        <Text style={styles.primaryBtnText}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

export function SecondaryButton({
  title,
  onPress,
  disabled,
  textColor = colors.text1,
  borderColor = colors.border2,
  style,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  textColor?: string;
  borderColor?: string;
  style?: ViewStyle;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.78}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={[
        styles.secondaryBtn,
        { borderColor, opacity: disabled ? 0.5 : 1 },
        style,
      ]}
    >
      <Text style={[styles.secondaryBtnText, { color: textColor }]}>{title}</Text>
    </TouchableOpacity>
  );
}

export function InputField({
  label,
  error,
  rightElement,
  style,
  ...props
}: TextInputProps & {
  label?: string;
  error?: string;
  rightElement?: React.ReactNode;
}) {
  return (
    <View style={styles.fieldWrap}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <View style={styles.inputRow}>
        <TextInput
          placeholderTextColor={colors.text3}
          {...props}
          style={[
            styles.input,
            props.multiline ? styles.multilineInput : null,
            rightElement ? { paddingRight: 44 } : null,
            style,
          ]}
        />
        {rightElement ? <View style={styles.inputRight}>{rightElement}</View> : null}
      </View>
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

export interface SelectOption {
  label: string;
  value: string;
  subtitle?: string;
}

export function SelectField({
  label,
  value,
  options,
  placeholder = 'Select...',
  onChange,
  disabled,
}: {
  label?: string;
  value: string;
  options: SelectOption[];
  placeholder?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <View style={styles.fieldWrap}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TouchableOpacity
        activeOpacity={0.75}
        disabled={disabled}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        style={[styles.selectTrigger, disabled && { opacity: 0.55 }]}
      >
        <Text
          style={[styles.selectText, !selected && { color: colors.text3 }]}
          numberOfLines={1}
        >
          {selected ? selected.label : placeholder}
        </Text>
        <Text style={styles.selectChevron}>▾</Text>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.selectSheet} onPress={() => {}}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{label || 'Choose Option'}</Text>
              <TouchableOpacity onPress={() => setOpen(false)} style={styles.closeBtn}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 340 }}>
              {options.map((opt) => {
                const active = opt.value === value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    style={[styles.selectOption, active && styles.selectOptionActive]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.selectOptionText, active && { color: colors.portalAccentSoft, fontWeight: '700' }]}>
                        {opt.label}
                      </Text>
                      {opt.subtitle ? (
                        <Text style={styles.selectOptionSub}>{opt.subtitle}</Text>
                      ) : null}
                    </View>
                    {active ? <Text style={{ color: colors.portalAccent, fontWeight: '800' }}>✓</Text> : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

export function ErrorBanner({
  message,
  isSuccess,
}: {
  message?: string | null;
  isSuccess?: boolean;
}) {
  if (!message) return null;
  return (
    <View
      style={[
        styles.banner,
        isSuccess
          ? { backgroundColor: colors.greenDim, borderColor: colors.greenBorder }
          : { backgroundColor: colors.redDim, borderColor: colors.redBorder },
      ]}
    >
      <Text style={[styles.bannerText, { color: isSuccess ? colors.greenSoft : colors.redSoft }]}>
        {message}
      </Text>
    </View>
  );
}

export function LoadingCard({ text = 'Loading...' }: { text?: string }) {
  return (
    <Card style={styles.centerBox}>
      <ActivityIndicator size="large" color={colors.portalAccent} />
      <Text style={styles.loadingText}>{text}</Text>
    </Card>
  );
}

export function EmptyState({
  emoji,
  title,
  subtitle,
  action,
}: {
  emoji: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <Card style={styles.centerBox}>
      <Text style={{ fontSize: 42, marginBottom: 10 }}>{emoji}</Text>
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.emptySub}>{subtitle}</Text> : null}
      {action ? <View style={{ marginTop: 14 }}>{action}</View> : null}
    </Card>
  );
}

export function PortalModal({
  visible,
  onClose,
  title,
  icon,
  children,
  scrollEnabled = true,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  icon?: string;
  children: React.ReactNode;
  scrollEnabled?: boolean;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.modalBackdrop} edges={['top', 'bottom']}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle} numberOfLines={2}>
              {icon ? `${icon} ` : ''}
              {title}
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close modal">
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView
            scrollEnabled={scrollEnabled}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.border2,
    borderRadius: radius.md + 2,
    padding: spacing.lg,
  },
  subPanel: {
    backgroundColor: colors.bgCard2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm + 2,
    padding: spacing.md,
  },
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  statCard: {
    flexGrow: 1,
    width: '100%',
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.border2,
    borderLeftWidth: 4,
    borderRadius: radius.md + 2,
    padding: 13,
  },
  statEmoji: { fontSize: 20, marginBottom: 6 },
  statValue: { fontSize: 20, fontWeight: '800', lineHeight: 24 },
  statLabel: { fontSize: 12, color: colors.text2, marginTop: 4, fontWeight: '600' },
  primaryBtn: {
    minHeight: 44,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  primaryBtnText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    minHeight: 42,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    backgroundColor: colors.bgHover,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  fieldWrap: { marginBottom: 12 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text2,
    marginBottom: 6,
  },
  inputRow: { position: 'relative', justifyContent: 'center' },
  input: {
    backgroundColor: colors.bgCard2,
    borderWidth: 1,
    borderColor: colors.border2,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    color: colors.text1,
    fontSize: 14,
  },
  multilineInput: {
    minHeight: 82,
    textAlignVertical: 'top',
  },
  inputRight: {
    position: 'absolute',
    right: 10,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  fieldError: {
    color: colors.redLight,
    fontSize: 12,
    marginTop: 4,
  },
  selectTrigger: {
    backgroundColor: colors.bgCard2,
    borderWidth: 1,
    borderColor: colors.border2,
    borderRadius: 9,
    paddingHorizontal: 12,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectText: {
    flex: 1,
    color: colors.text1,
    fontSize: 14,
  },
  selectChevron: {
    color: colors.text2,
    fontSize: 14,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: 16,
  },
  selectSheet: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.border2,
    borderRadius: radius.lg,
    overflow: 'hidden',
    maxHeight: '75%',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sheetTitle: { color: colors.text1, fontSize: 15, fontWeight: '700' },
  selectOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  selectOptionActive: {
    backgroundColor: colors.portalAccentDim,
  },
  selectOptionText: { color: colors.text1, fontSize: 14 },
  selectOptionSub: { color: colors.text2, fontSize: 12, marginTop: 2 },
  banner: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 12,
  },
  bannerText: { fontSize: 13.5, fontWeight: '600', lineHeight: 19 },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 20,
  },
  loadingText: { color: colors.text2, marginTop: 12, fontSize: 14 },
  emptyTitle: { color: colors.text1, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  emptySub: { color: colors.text2, fontSize: 13.5, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  modalCard: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.border2,
    borderRadius: radius.lg,
    padding: 18,
    maxHeight: '90%',
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    flex: 1,
    color: colors.text1,
    fontSize: 16.5,
    fontWeight: '800',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.bgCard2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: { color: colors.text2, fontSize: 16, fontWeight: '700' },
});

