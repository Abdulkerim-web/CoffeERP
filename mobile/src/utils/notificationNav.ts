export const NOTIF_TYPE_CONFIG: Record<string, { icon: string; color: string; bg: string }> = {
  ORDER:             { icon: '🛒', color: '#6366f1', bg: 'rgba(99,102,241,0.14)' },
  APPROVAL:          { icon: '✅', color: '#10b981', bg: 'rgba(16,185,129,0.14)' },
  STOCK_ALERT:       { icon: '🚨', color: '#ef4444', bg: 'rgba(239,68,68,0.14)' },
  PAYMENT:           { icon: '💳', color: '#f59e0b', bg: 'rgba(245,158,11,0.14)' },
  DELIVERY:          { icon: '🚚', color: '#06b6d4', bg: 'rgba(6,182,212,0.14)' },
  MAINTENANCE:       { icon: '🔧', color: '#8b5cf6', bg: 'rgba(139,92,246,0.14)' },
  PAYROLL:           { icon: '💰', color: '#10b981', bg: 'rgba(16,185,129,0.14)' },
  GENERAL:           { icon: 'ℹ️', color: '#94a3b8', bg: 'rgba(100,116,139,0.14)' },
  PURCHASE_REQUEST:  { icon: '📋', color: '#6366f1', bg: 'rgba(99,102,241,0.14)' },
  SUPPLIER_RESPONSE: { icon: '🤝', color: '#06b6d4', bg: 'rgba(6,182,212,0.14)' },
  REQUEST_APPROVED:  { icon: '👍', color: '#10b981', bg: 'rgba(16,185,129,0.14)' },
  PURCHASE_ORDER:    { icon: '📄', color: '#8b5cf6', bg: 'rgba(139,92,246,0.14)' },
  QC_UPDATE:         { icon: '🔬', color: '#0ea5e9', bg: 'rgba(14,165,233,0.14)' },
  ALERT:             { icon: '🚨', color: '#ef4444', bg: 'rgba(239,68,68,0.14)' },
  INFO:              { icon: 'ℹ️', color: '#06b6d4', bg: 'rgba(6,182,212,0.14)' },
  WARNING:           { icon: '⚠️', color: '#f59e0b', bg: 'rgba(245,158,11,0.14)' },
  SUCCESS:           { icon: '✅', color: '#10b981', bg: 'rgba(16,185,129,0.14)' },
  SYSTEM:            { icon: '⚙️', color: '#8b5cf6', bg: 'rgba(139,92,246,0.14)' },
  HR:                { icon: '👤', color: '#f59e0b', bg: 'rgba(245,158,11,0.14)' },
};

export function getNotificationOutcomeBadge(n: { type?: string; title?: string; message?: string }) {
  const text = `${n.title || ''} ${n.message || ''}`.toLowerCase();
  if (
    n.type === 'STOCK_ALERT' ||
    text.includes('rejected') ||
    text.includes('not approved') ||
    text.includes('failed') ||
    text.includes('cancelled') ||
    text.includes('quarantined') ||
    text.includes('blocked')
  ) {
    return {
      label: text.includes('failed') ? 'Alert' : text.includes('cancelled') ? 'Cancelled' : 'Rejected / Alert',
      color: '#f87171',
      bg: 'rgba(239,68,68,0.16)',
    };
  }
  if (
    text.includes('awaiting') ||
    text.includes('required') ||
    text.includes('processing') ||
    text.includes('confirm receipt') ||
    text.includes('review proof')
  ) {
    return { label: 'Action Required', color: '#fbbf24', bg: 'rgba(245,158,11,0.16)' };
  }
  if (
    text.includes('delivered') ||
    text.includes('pod confirmed') ||
    text.includes('successfully') ||
    text.includes('completed') ||
    text.includes('passed') ||
    text.includes('approved') ||
    text.includes('verified') ||
    text.includes('entered permanent')
  ) {
    return {
      label: text.includes('delivered') ? 'Delivered' : 'Completed',
      color: '#34d399',
      bg: 'rgba(16,185,129,0.16)',
    };
  }
  return null;
}

export type NotificationNavTarget =
  | { screen: 'OrderDetail'; params: { orderId: string } }
  | { screen: 'Invoices' }
  | { screen: 'Orders' }
  | { screen: 'SupplierPortal'; params?: { tab?: 'requests' | 'payments' } }
  | { screen: 'DriverDeliveries' };

export function getNotificationTarget(
  n: { type?: string; entityType?: string; entityId?: string },
  userRole?: string,
): NotificationNavTarget | null {
  const et = (n.entityType || '').toUpperCase();

  if (userRole === 'CUSTOMER') {
    if (et === 'ORDER' && n.entityId) return { screen: 'OrderDetail', params: { orderId: n.entityId } };
    if (n.type === 'PAYMENT') return { screen: 'Invoices' };
    return { screen: 'Orders' };
  }

  if (userRole === 'SUPPLIER') {
    if (n.type === 'PAYMENT' || et === 'SUPPLIERPAYMENT' || et === 'SUPPLIER_PAYABLE') {
      return { screen: 'SupplierPortal', params: { tab: 'payments' } };
    }
    return { screen: 'SupplierPortal', params: { tab: 'requests' } };
  }

  if (userRole === 'DELIVERY_DRIVER') {
    return { screen: 'DriverDeliveries' };
  }

  return null;
}

