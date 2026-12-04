export const NOTIF_TYPE_CONFIG: Record<string, { icon: string; color: string; bg: string }> = {
  ORDER:             { icon: '🛒', color: '#6366f1', bg: 'rgba(99,102,241,.12)' },
  APPROVAL:          { icon: '✅', color: '#10b981', bg: 'rgba(16,185,129,.12)' },
  STOCK_ALERT:       { icon: '🚨', color: '#ef4444', bg: 'rgba(239,68,68,.12)' },
  PAYMENT:           { icon: '💳', color: '#f59e0b', bg: 'rgba(245,158,11,.12)' },
  DELIVERY:          { icon: '🚚', color: '#06b6d4', bg: 'rgba(6,182,212,.12)' },
  MAINTENANCE:       { icon: '🔧', color: '#8b5cf6', bg: 'rgba(139,92,246,.12)' },
  PAYROLL:           { icon: '💰', color: '#10b981', bg: 'rgba(16,185,129,.12)' },
  GENERAL:           { icon: 'ℹ️', color: '#64748b', bg: 'rgba(100,116,139,.12)' },
  PURCHASE_REQUEST:  { icon: '📋', color: '#6366f1', bg: 'rgba(99,102,241,.12)' },
  SUPPLIER_RESPONSE: { icon: '🤝', color: '#06b6d4', bg: 'rgba(6,182,212,.12)' },
  REQUEST_APPROVED:  { icon: '👍', color: '#10b981', bg: 'rgba(16,185,129,.12)' },
  PURCHASE_ORDER:    { icon: '📄', color: '#8b5cf6', bg: 'rgba(139,92,246,.12)' },
  QC_UPDATE:         { icon: '🔬', color: '#0ea5e9', bg: 'rgba(14,165,233,.12)' },
  // Legacy types
  ALERT:             { icon: '🚨', color: '#ef4444', bg: 'rgba(239,68,68,.12)' },
  INFO:              { icon: 'ℹ️', color: '#06b6d4', bg: 'rgba(6,182,212,.12)' },
  WARNING:           { icon: '⚠️', color: '#f59e0b', bg: 'rgba(245,158,11,.12)' },
  SUCCESS:           { icon: '✅', color: '#10b981', bg: 'rgba(16,185,129,.12)' },
  SYSTEM:            { icon: '⚙️', color: '#8b5cf6', bg: 'rgba(139,92,246,.12)' },
  HR:                { icon: '👤', color: '#f59e0b', bg: 'rgba(245,158,11,.12)' },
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
    return { label: text.includes('failed') ? 'Alert' : text.includes('cancelled') ? 'Cancelled' : 'Rejected / Alert', color: '#ef4444', bg: 'rgba(239,68,68,.15)' };
  }
  if (
    text.includes('awaiting') ||
    text.includes('required') ||
    text.includes('processing') ||
    text.includes('confirm receipt') ||
    text.includes('review proof')
  ) {
    return { label: 'Action Required', color: '#f59e0b', bg: 'rgba(245,158,11,.15)' };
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
    return { label: text.includes('delivered') ? 'Delivered' : 'Completed', color: '#10b981', bg: 'rgba(16,185,129,.15)' };
  }
  return null;
}

export function getNotificationTargetRoute(
  n: { type?: string; title?: string; message?: string; entityType?: string; entityId?: string },
  userRole?: string,
): string | null {
  const et = (n.entityType || '').toUpperCase();
  const text = `${n.title || ''} ${n.message || ''}`.toLowerCase();

  if (userRole === 'CUSTOMER') {
    if (et === 'ORDER' && n.entityId) return `/customer-portal/orders/${n.entityId}`;
    if (n.type === 'PAYMENT') return '/customer-portal/invoices';
    return '/customer-portal/orders';
  }

  if (userRole === 'SUPPLIER') return '/supplier-portal';
  if (userRole === 'DELIVERY_DRIVER') return '/delivery';

  if (userRole === 'ACCOUNTANT') {
    if (et === 'CUSTOMERPAYMENTSUBMISSION') return '/finance?tab=payments';
    if (et === 'EXPENSERECORD') return '/finance?tab=expenses';
    if (et === 'MATERIALPURCHASE') return '/finance?tab=materials';
    if (et === 'PAYROLLRUN') return '/finance?tab=payroll';
    if (et === 'ORDERFULFILLMENT' || n.type === 'ORDER') return '/orders';
    if (
      et === 'PURCHASE_ORDER' ||
      et === 'PURCHASE_REQUEST' ||
      et === 'RECEIVING_RECORD' ||
      et === 'QUALITY_INSPECTION' ||
      et === 'SUPPLIER_PAYABLE' ||
      n.type === 'PAYMENT'
    ) {
      return '/finance?tab=payments';
    }
    return '/notifications';
  }

  if (et === 'GREEN_HANDOVER') {
    if (userRole === 'STORE_KEEPER') return '/green-preparation';
    if (userRole === 'HEAD_ROASTER') return '/roaster-dashboard';
    return '/roasting';
  }
  if (et === 'GREEN_HANDOVER_RESERVE') {
    if (userRole === 'STORE_KEEPER') return '/green-preparation?tab=reserve';
    if (userRole === 'HEAD_ROASTER') return '/roaster-dashboard';
    return '/roasting';
  }
  if (et === 'GREEN_HANDOVER_RETURNED') {
    if (userRole === 'STORE_KEEPER') return '/green-preparation?tab=returned';
    if (userRole === 'HEAD_ROASTER') return '/roaster-dashboard';
    return '/roasting';
  }
  if (et === 'ROASTED_HANDOVER') {
    if (userRole === 'HEAD_ROASTER') return '/roaster-dashboard';
    return '/roasted-receiving';
  }
  if (et === 'GREEN_HANDOVER_DISCREPANCY') {
    if (userRole === 'STORE_KEEPER') return '/green-preparation?tab=handovers';
    if (userRole === 'HEAD_ROASTER') return '/roaster-dashboard';
    return '/roasting';
  }
  if (et === 'CUSTOMERPAYMENTSUBMISSION') return '/fulfillment?tab=payment_review';
  if (et === 'HANDOVERDISCREPANCY') return '/fulfillment?tab=discrepancies';
  if (et === 'ORDERFULFILLMENT') return '/fulfillment';
  if (et === 'DELIVERYRECORD') return '/delivery';
  if (et === 'INVENTORYLOT') return '/inventory';
  if (et === 'BANKACCOUNT') return '/banking';
  if (et === 'CUSTOMERRECEIVABLE') return '/payments';
  if (et === 'PACKING_JOB' || et === 'PACKAGING_JOB') return '/packaging';
  if (et === 'ORDER') return '/orders';
  if (et === 'MATERIALPURCHASE') return '/general-materials';
  if (et === 'EXPENSERECORD') return '/expenses';
  if (et === 'PAYROLLRUN') return '/payroll';
  if (et === 'LEAVEREQUEST') return '/hr?tab=leaves';
  if (et === 'ATTENDANCECORRECTIONREQUEST') return '/hr?tab=shifts';
  if (et === 'CUSTOMERREGISTRATIONAPPLICATION') return '/customer-registrations';

  if (et === 'ROASTING_JOB' || et === 'ROASTING_BATCH') {
    if (userRole === 'INVENTORY_MANAGER' || userRole === 'STORE_KEEPER') return '/packaging';
    return userRole === 'HEAD_ROASTER' ? '/roaster-dashboard' : '/roasting';
  }

  if (
    et === 'PURCHASE_ORDER' ||
    et === 'PURCHASE_REQUEST' ||
    et === 'RECEIVING_RECORD' ||
    et === 'QUALITY_INSPECTION' ||
    et === 'SUPPLIER_PAYABLE'
  ) {
    if (userRole === 'ACCOUNTANT') return '/payments';
    if (userRole === 'QUALITY_INSPECTOR') return '/qc-inspections';
    if (userRole === 'STORE_KEEPER') return '/receiving';
    if (userRole === 'INVENTORY_MANAGER') {
      return text.includes('permanent inventory') || text.includes('new inventory') ? '/inventory' : '/receiving';
    }
    if (n.type === 'PAYMENT' || text.includes('supplier payment')) return '/payments';
    if (text.includes('stage 2') || text.includes('stage 3') || text.includes('stage 4') || text.includes('receiving') || text.includes('qc')) {
      return '/receiving';
    }
    return '/procurement';
  }

  if (n.type === 'ORDER') return '/orders';
  if (n.type === 'DELIVERY') return '/delivery';
  if (n.type === 'PAYMENT') return '/payments';
  if (n.type === 'STOCK_ALERT') return '/inventory';
  if (n.type === 'QC_UPDATE') return userRole === 'QUALITY_INSPECTOR' ? '/qc-inspections' : '/receiving';
  if (n.type === 'PURCHASE_ORDER' || n.type === 'PURCHASE_REQUEST' || n.type === 'REQUEST_APPROVED') return '/procurement';
  return null;
}
