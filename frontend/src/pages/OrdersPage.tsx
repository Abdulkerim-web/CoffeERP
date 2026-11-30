import React, { useState, useEffect } from 'react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';
import Modal, { SubmitBtn, Badge } from '../components/Modal';
import { exportOrdersPDF } from '../utils/pdfExport';

const thStyle: React.CSSProperties = {
  padding: '0.75rem 1rem',
  textAlign: 'left',
  fontSize: '0.72rem',
  fontWeight: 700,
  color: 'var(--text-muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  borderBottom: '1px solid var(--border-subtle)',
  whiteSpace: 'nowrap',
};

const tdStyle: React.CSSProperties = {
  padding: '0.85rem 1rem',
  fontSize: '0.83rem',
  color: 'var(--text-secondary)',
  borderBottom: '1px solid rgba(255,255,255,0.04)',
};

const ROAST_LEVELS = [
  { value: 'LIGHT', label: 'Light Roast' },
  { value: 'MEDIUM_LIGHT', label: 'Medium-Light' },
  { value: 'MEDIUM', label: 'Medium Roast' },
  { value: 'MEDIUM_DARK', label: 'Medium-Dark' },
  { value: 'DARK', label: 'Dark Roast' },
  { value: 'FRENCH', label: 'French / Italian' },
];

const ORDER_STATUS_FILTERS = [
  'ALL',
  'DRAFT',
  'PENDING_APPROVAL',
  'APPROVED',
  'CONFIRMED',
  'IN_PRODUCTION',
  'READY_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
  'REJECTED',
];

interface OrderLineState {
  productForm: 'WHOLE_BEAN' | 'GROUND';
  originId: string;
  roastLevel: string;
  packageSizeId: string;
  packagingMaterialId?: string;
  quantity: number;
  unitPrice: number;
}

export default function OrdersPage() {
  const user = useAuthStore((s) => s.user);
  const isAccountant = user?.role === 'ACCOUNTANT';
  const [activeTab, setActiveTab] = useState<'orders' | 'approval_queue' | 'finished_goods' | 'customers'>('orders');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Primary Data
  const [orders, setOrders] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [origins, setOrigins] = useState<any[]>([]);
  const [packageSizes, setPackageSizes] = useState<any[]>([]);
  const [packagingMaterials, setPackagingMaterials] = useState<any[]>([]);
  const [finishedGoodsStock, setFinishedGoodsStock] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Modals
  const [openCreate, setOpenCreate] = useState(false);
  const [openReview, setOpenReview] = useState(false);
  const [openDetail, setOpenDetail] = useState(false);
  const [openCancel, setOpenCancel] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Selected Order for review/detail/cancel
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [orderFeasibility, setOrderFeasibility] = useState<any>(null);
  const [orderReservations, setOrderReservations] = useState<any[]>([]);
  const [cancelReason, setCancelReason] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);
  const [managerNotes, setManagerNotes] = useState('');
  const [autoReserve, setAutoReserve] = useState(true);

  // Create Order Form State
  const initialForm = {
    customerId: '',
    deliveryDate: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
    deliveryAddress: '',
    paymentTerms: 'NET_30',
    customerInstructions: '',
    notes: '',
  };
  const [orderForm, setOrderForm] = useState(initialForm);

  const initialLine: OrderLineState = {
    productForm: 'WHOLE_BEAN',
    originId: '',
    roastLevel: 'MEDIUM',
    packageSizeId: '',
    quantity: 20,
    unitPrice: 850,
  };
  const [lineItems, setLineItems] = useState<OrderLineState[]>([initialLine]);

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [rOrders, rStats, rCust, rOrig, rSizes, rMats, rPacked] = await Promise.all([
        api.get('/orders?limit=100'),
        api.get('/orders/stats').catch(() => ({ data: { data: null } })),
        isAccountant ? Promise.resolve({ data: { data: [] } }) : api.get('/customers?limit=100').catch(() => ({ data: { data: [] } })),
        isAccountant ? Promise.resolve({ data: { data: [] } }) : api.get('/inventory/origins').catch(() => ({ data: { data: [] } })),
        isAccountant ? Promise.resolve({ data: { data: [] } }) : api.get('/packaging/package-sizes').catch(() => ({ data: { data: [] } })),
        isAccountant ? Promise.resolve({ data: { data: [] } }) : api.get('/packaging/materials').catch(() => ({ data: { data: [] } })),
        isAccountant ? Promise.resolve({ data: { data: [] } }) : api.get('/inventory?type=PACKED').catch(() => ({ data: { data: [] } })),
      ]);

      const ordList = Array.isArray(rOrders.data?.data) ? rOrders.data.data : [];
      setOrders(ordList);
      setStats(rStats.data?.data || null);

      const custList = Array.isArray(rCust.data?.data) ? rCust.data.data : [];
      setCustomers(custList);

      const origList = Array.isArray(rOrig.data?.data) ? rOrig.data.data : [];
      setOrigins(origList);

      const sizeList = Array.isArray(rSizes.data?.data) ? rSizes.data.data : [];
      setPackageSizes(sizeList);

      const matList = Array.isArray(rMats.data?.data) ? rMats.data.data : [];
      setPackagingMaterials(matList);

      const packedList = Array.isArray(rPacked.data?.data) ? rPacked.data.data : [];
      setFinishedGoodsStock(packedList);

      // Default the first line item with active origin and package size
      if (origList.length > 0 && !initialLine.originId) {
        initialLine.originId = origList[0].id;
      }
      if (sizeList.length > 0 && !initialLine.packageSizeId) {
        initialLine.packageSizeId = sizeList[0].id;
      }
      setLineItems([{ ...initialLine }]);
    } catch (err: any) {
      console.error('Failed to load orders workspace data:', err);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }

  // -------------------------------------------------------------
  // Line Items Builder Handlers
  // -------------------------------------------------------------
  function addLineItem() {
    const defaultOrigin = origins[0]?.id || '';
    const defaultSize = packageSizes[0]?.id || '';
    setLineItems((prev) => [
      ...prev,
      {
        productForm: 'WHOLE_BEAN',
        originId: defaultOrigin,
        roastLevel: 'MEDIUM',
        packageSizeId: defaultSize,
        quantity: 10,
        unitPrice: 850,
      },
    ]);
  }

  function removeLineItem(index: number) {
    if (lineItems.length <= 1) return;
    setLineItems((prev) => prev.filter((_, i) => i !== index));
  }

  function updateLineItem(index: number, field: keyof OrderLineState, value: any) {
    setLineItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  }

  // Authoritative calculations
  const subtotal = lineItems.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0), 0);
  const vatAmount = subtotal * 0.15;
  const grandTotal = subtotal + vatAmount;

  // -------------------------------------------------------------
  // Order Actions
  // -------------------------------------------------------------
  async function submitCreateOrder(submitForApproval: boolean) {
    if (!orderForm.customerId) {
      alert('Please select a commercial customer.');
      return;
    }
    if (lineItems.length === 0) {
      alert('Please add at least one product line item.');
      return;
    }
    for (const item of lineItems) {
      if (!item.originId || !item.packageSizeId || item.quantity <= 0) {
        alert('Please complete all origin, package size, and quantity fields on each product line.');
        return;
      }
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await api.post('/orders', {
        customerId: orderForm.customerId,
        deliveryDate: orderForm.deliveryDate ? new Date(orderForm.deliveryDate).toISOString() : undefined,
        deliveryAddress: orderForm.deliveryAddress || undefined,
        paymentTerms: orderForm.paymentTerms,
        customerInstructions: orderForm.customerInstructions || undefined,
        notes: orderForm.notes || undefined,
        submitForApproval,
        lineItems: lineItems.map((li) => ({
          productForm: li.productForm,
          originId: li.originId,
          roastLevel: li.roastLevel,
          packageSizeId: li.packageSizeId,
          packagingMaterialId: li.packagingMaterialId || undefined,
          quantity: Number(li.quantity),
          unitPrice: Number(li.unitPrice),
        })),
      });

      setOpenCreate(false);
      resetCreateForm();
      loadAll();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message ?? 'Failed to create sales order');
    } finally {
      setSaving(false);
    }
  }

  function resetCreateForm() {
    setOrderForm(initialForm);
    setLineItems([{ ...initialLine }]);
    setErrorMsg(null);
  }

  async function openReviewModal(order: any) {
    setSelectedOrder(order);
    setIsRejecting(false);
    setRejectReason('');
    setManagerNotes('');
    setAutoReserve(true);
    setErrorMsg(null);
    setOpenReview(true);

    try {
      const res = await api.get(`/orders/${order.id}/feasibility`);
      setOrderFeasibility(res.data?.data || null);
    } catch (err) {
      console.error('Failed to check feasibility:', err);
      setOrderFeasibility(null);
    }
  }

  async function handleApproveOrder() {
    if (!selectedOrder) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await api.put(`/orders/${selectedOrder.id}/approve`, {
        notes: managerNotes || undefined,
        autoReserve,
      });
      setOpenReview(false);
      loadAll();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message ?? 'Failed to approve order');
    } finally {
      setSaving(false);
    }
  }

  async function handleRejectOrder() {
    if (!selectedOrder) return;
    if (!rejectReason || rejectReason.trim().length < 5) {
      setErrorMsg('Mandatory rejection reason required (at least 5 characters).');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await api.put(`/orders/${selectedOrder.id}/reject`, {
        reason: rejectReason.trim(),
      });
      setOpenReview(false);
      loadAll();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message ?? 'Failed to reject order');
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitDraft(orderId: string) {
    try {
      await api.put(`/orders/${orderId}/submit`);
      loadAll();
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to submit order for approval');
    }
  }

  async function openDetailModal(order: any) {
    setSelectedOrder(order);
    setOpenDetail(true);
    try {
      const [detailRes, res] = await Promise.all([
        api.get(`/orders/${order.id}`),
        api.get(`/orders/${order.id}/reservations`),
      ]);
      if (detailRes.data?.data) {
        setSelectedOrder(detailRes.data.data);
      }
      setOrderReservations(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (err) {
      console.error('Failed to load order details/reservations:', err);
      setOrderReservations([]);
    }
  }

  function startCancelOrder(order: any) {
    setSelectedOrder(order);
    setCancelReason('');
    setErrorMsg(null);
    setOpenCancel(true);
  }

  async function confirmCancelOrder() {
    if (!selectedOrder) return;
    if (!cancelReason.trim()) {
      setErrorMsg('Please specify a cancellation reason.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await api.put(`/orders/${selectedOrder.id}/cancel`, {
        reason: cancelReason.trim(),
      });
      setOpenCancel(false);
      loadAll();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message ?? 'Failed to cancel order');
    } finally {
      setSaving(false);
    }
  }

  // Pre-fill create order modal from Finished Goods Catalog
  function prefillOrderFromStock(stockLot: any) {
    const matchedSize = packageSizes.find((p) => p.name === stockLot.packageSize || p.id === stockLot.packageSizeId);
    setLineItems([
      {
        productForm: stockLot.productForm || 'WHOLE_BEAN',
        originId: stockLot.originId || (origins.find((o) => o.name === stockLot.origin || o.code === stockLot.origin)?.id || ''),
        roastLevel: stockLot.roastLevel || 'MEDIUM',
        packageSizeId: matchedSize?.id || packageSizes[0]?.id || '',
        quantity: Math.min(20, stockLot.availablePackages || 20),
        unitPrice: 850,
      },
    ]);
    setActiveTab('orders');
    setOpenCreate(true);
  }

  // -------------------------------------------------------------
  // Filtered Orders
  // -------------------------------------------------------------
  const filteredOrders = orders.filter((o) => {
    if (activeTab === 'approval_queue') {
      if (o.status !== 'PENDING_APPROVAL') return false;
    } else {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchNo = o.orderNo?.toLowerCase().includes(q);
      const matchCust = o.customers?.name?.toLowerCase().includes(q) || o.customer?.name?.toLowerCase().includes(q);
      const matchAddr = o.deliveryAddress?.toLowerCase().includes(q);
      return matchNo || matchCust || matchAddr;
    }
    return true;
  });

  const pendingApprovalCount = orders.filter((o) => o.status === 'PENDING_APPROVAL').length;
  const confirmedCount = orders.filter((o) => o.status === 'CONFIRMED' || o.status === 'APPROVED').length;
  const totalRevenueETB = stats?.totalRevenue || orders.reduce((s, o) => s + (o.totalAmount || 0), 0);
  const finishedGoodsBagsOnHand = finishedGoodsStock.reduce((s, l) => s + (l.packageCount || l.availablePackages || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: 1400, margin: '0 auto', width: '100%' }}>
      {/* Page Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 28 }}>📋</span>
            <div>
              <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                Sales Management & Commercial Orders
              </h1>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '4px 0 0' }}>
                Customer orders, manager review, 15% VAT pricing, and finished goods inventory reservation
              </p>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={() => exportOrdersPDF(filteredOrders)}
            style={{
              padding: '9px 16px',
              background: 'rgba(16,185,129,0.1)',
              border: '1px solid rgba(16,185,129,0.3)',
              borderRadius: 8,
              color: '#10b981',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <span>⬇️</span> Export PDF
          </button>

          {isAccountant && (
            <span
              style={{
                padding: '7px 14px',
                borderRadius: 8,
                background: 'rgba(212,165,116,0.14)',
                border: '1px solid rgba(212,165,116,0.4)',
                color: '#D4A574',
                fontSize: 12,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              👁️ View Only · Financial Context
            </span>
          )}

          {!isAccountant && (
            <button
              onClick={() => {
                resetCreateForm();
                setOpenCreate(true);
              }}
              style={{
                padding: '10px 22px',
                background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                border: 'none',
                borderRadius: 8,
                color: '#fff',
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                boxShadow: '0 4px 12px rgba(99,102,241,0.3)',
              }}
            >
              <span>+</span> New Sales Order
            </button>
          )}
        </div>
      </div>

      {/* Production KPI Dashboard */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        <div className="card" style={{ padding: '1.2rem', borderTop: '4px solid #6366f1', background: 'rgba(99,102,241,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Total Orders
            </span>
            <span style={{ fontSize: 20 }}>📋</span>
          </div>
          <div style={{ fontSize: 32, fontWeight: 900, color: 'var(--text-primary)', marginTop: 8 }}>{orders.length}</div>
          <div style={{ fontSize: 11, color: '#6366f1', marginTop: 4, fontWeight: 600 }}>Commercial volume to date</div>
        </div>

        <div className="card" style={{ padding: '1.2rem', borderTop: '4px solid #10b981', background: 'rgba(16,185,129,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Commercial Revenue (Inc. VAT)
            </span>
            <span style={{ fontSize: 20 }}>💰</span>
          </div>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#10b981', marginTop: 8 }}>
            ETB {totalRevenueETB.toLocaleString()}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Authoritative pricing + 15% VAT</div>
        </div>

        <div
          className="card"
          onClick={() => setActiveTab('approval_queue')}
          style={{
            padding: '1.2rem',
            borderTop: '4px solid #f59e0b',
            background: pendingApprovalCount > 0 ? 'rgba(245,158,11,0.08)' : 'rgba(245,158,11,0.04)',
            cursor: 'pointer',
            transition: 'transform 0.15s ease',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Pending Manager Review
            </span>
            <span style={{ fontSize: 20 }}>⏳</span>
          </div>
          <div style={{ fontSize: 32, fontWeight: 900, color: pendingApprovalCount > 0 ? '#f59e0b' : 'var(--text-muted)', marginTop: 8 }}>
            {pendingApprovalCount}
          </div>
          <div style={{ fontSize: 11, color: pendingApprovalCount > 0 ? '#f59e0b' : 'var(--text-muted)', marginTop: 4, fontWeight: 600 }}>
            {pendingApprovalCount > 0 ? '⚠️ Action Required · Click to review' : 'Queue clear'}
          </div>
        </div>

        <div className="card" style={{ padding: '1.2rem', borderTop: '4px solid #8b5cf6', background: 'rgba(139,92,246,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Reserved & Confirmed
            </span>
            <span style={{ fontSize: 20 }}>🔒</span>
          </div>
          <div style={{ fontSize: 32, fontWeight: 900, color: '#8b5cf6', marginTop: 8 }}>{confirmedCount}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Stock allocated & reserved</div>
        </div>

        {!isAccountant && (
          <div
            className="card"
            onClick={() => setActiveTab('finished_goods')}
            style={{ padding: '1.2rem', borderTop: '4px solid #06b6d4', background: 'rgba(6,182,212,0.04)', cursor: 'pointer' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Finished Goods In Store
              </span>
              <span style={{ fontSize: 20 }}>📦</span>
            </div>
            <div style={{ fontSize: 32, fontWeight: 900, color: '#06b6d4', marginTop: 8 }}>
              {finishedGoodsBagsOnHand} <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-muted)' }}>bags</span>
            </div>
            <div style={{ fontSize: 11, color: '#06b6d4', marginTop: 4, fontWeight: 600 }}>Available in WH-FINISHED</div>
          </div>
        )}
      </div>

      {/* Tabs Navigation */}
      <div style={{ display: 'flex', gap: 6, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 4, overflowX: 'auto', flexWrap: 'nowrap', WebkitOverflowScrolling: 'touch' as any }}>
        {[
          { key: 'orders', label: '📋 All Sales Orders', count: orders.length },
          ...(!isAccountant
            ? [
                { key: 'approval_queue', label: '⏳ Manager Approval Queue', count: pendingApprovalCount, highlight: pendingApprovalCount > 0 },
                { key: 'finished_goods', label: '📦 Finished Goods Stock Catalog', count: finishedGoodsStock.length },
                { key: 'customers', label: '👥 Commercial Clients Directory', count: customers.length },
              ]
            : []),
        ].map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              style={{
                padding: '9px 18px',
                background: isActive ? 'rgba(99,102,241,0.15)' : 'transparent',
                border: isActive ? '1px solid #6366f1' : '1px solid transparent',
                borderRadius: 8,
                color: isActive ? '#818cf8' : 'var(--text-muted)',
                fontWeight: isActive ? 800 : 600,
                fontSize: 13,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  style={{
                    padding: '1px 7px',
                    borderRadius: 12,
                    fontSize: 11,
                    background: tab.highlight ? '#f59e0b' : isActive ? '#6366f1' : 'rgba(255,255,255,0.08)',
                    color: tab.highlight ? '#000' : '#fff',
                    fontWeight: 700,
                  }}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: ALL SALES ORDERS & TAB 2: APPROVAL QUEUE */}
      {(activeTab === 'orders' || activeTab === 'approval_queue') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Filter Bar */}
          <div className="card" style={{ padding: '0.9rem', display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 10, flex: 1, minWidth: 280, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="text"
                className="modal-input"
                placeholder="🔍 Search orders by #, customer name, destination address..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ flex: 1, minWidth: 260, padding: '8px 14px', background: 'rgba(255,255,255,0.04)', borderRadius: 8 }}
              />

              {activeTab === 'orders' && (
                <select
                  className="modal-input modal-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  style={{ width: 180, padding: '8px 12px', background: 'rgba(255,255,255,0.04)', borderRadius: 8 }}
                >
                  {ORDER_STATUS_FILTERS.map((st) => (
                    <option key={st} value={st}>
                      {st.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
              Showing {filteredOrders.length} orders
            </div>
          </div>

          {/* Orders Table */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              {loading ? (
                <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <div style={{ fontSize: 24, marginBottom: 8 }}>⏳</div>
                  Loading sales orders...
                </div>
              ) : filteredOrders.length === 0 ? (
                <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <div style={{ fontSize: 24, marginBottom: 8 }}>📋</div>
                  {activeTab === 'approval_queue'
                    ? 'All pending orders have been reviewed. No approvals waiting.'
                    : 'No orders found matching criteria. Click "+ New Sales Order".'}
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Order No</th>
                      <th style={thStyle}>Customer & Destination</th>
                      <th style={thStyle}>Products Ordered</th>
                      <th style={thStyle}>Delivery Date</th>
                      <th style={thStyle}>Terms</th>
                      <th style={thStyle}>Subtotal & VAT</th>
                      <th style={thStyle}>Total Amount</th>
                      <th style={thStyle}>Status</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((o) => {
                      const cust = o.customers || o.customer;
                      return (
                        <tr
                          key={o.id}
                          style={{ transition: 'background 0.15s ease' }}
                          onMouseEnter={(e) => {
                            (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.03)';
                          }}
                          onMouseLeave={(e) => {
                            (e.currentTarget as HTMLElement).style.background = 'transparent';
                          }}
                        >
                          <td style={{ ...tdStyle, color: '#6366f1', fontWeight: 800, fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap' }}>
                              <span style={{ cursor: 'pointer' }} onClick={() => openDetailModal(o)}>
                                {o.orderNo}
                              </span>
                              {o.isUrgent && (
                                <span style={{ padding: '1px 6px', borderRadius: 99, fontSize: 10, fontWeight: 800, background: 'rgba(239,68,68,0.18)', color: '#f87171', border: '1px solid rgba(239,68,68,0.4)', whiteSpace: 'nowrap' }}>
                                  🚨 URGENT
                                </span>
                              )}
                              {o.requiresProduction && (
                                <span style={{ padding: '1px 6px', borderRadius: 99, fontSize: 10, fontWeight: 700, background: 'rgba(245,158,11,0.16)', color: '#fbbf24', whiteSpace: 'nowrap' }}>
                                  🔥 Roast Needed
                                </span>
                              )}
                            </div>
                          </td>

                          <td style={tdStyle}>
                            <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.9rem' }}>
                              {cust?.name || 'Commercial Customer'}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>
                              📍 {o.deliveryAddress || cust?.address || 'Addis Ababa'}
                            </div>
                          </td>

                          <td style={tdStyle}>
                            {o.order_line_items && o.order_line_items.length > 0 ? (
                              o.order_line_items.map((li: any, idx: number) => (
                                <div key={idx} style={{ fontSize: '0.75rem', marginBottom: 2 }}>
                                  <span style={{ fontWeight: 700, color: '#818cf8' }}>{li.quantity}x</span>{' '}
                                  {li.package_sizes?.name || '1kg'}{' '}
                                  {li.coffee_origins?.name || 'Origin'}{' '}
                                  <span
                                    style={{
                                      padding: '1px 5px',
                                      borderRadius: 4,
                                      fontSize: '0.68rem',
                                      background: li.productForm === 'GROUND' ? 'rgba(168,85,247,0.15)' : 'rgba(245,158,11,0.15)',
                                      color: li.productForm === 'GROUND' ? '#a855f7' : '#f59e0b',
                                      fontWeight: 700,
                                    }}
                                  >
                                    {li.productForm || 'WHOLE_BEAN'}
                                  </span>
                                </div>
                              ))
                            ) : (
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Standard order</span>
                            )}
                          </td>

                          <td style={{ ...tdStyle, fontSize: '0.8rem' }}>
                            {o.deliveryDate ? new Date(o.deliveryDate).toLocaleDateString() : '—'}
                          </td>

                          <td style={{ ...tdStyle, fontSize: '0.75rem' }}>
                            <span style={{ padding: '2px 6px', background: 'rgba(255,255,255,0.06)', borderRadius: 4 }}>
                              {o.paymentTerms || 'NET_30'}
                            </span>
                          </td>

                          <td style={{ ...tdStyle, fontSize: '0.75rem' }}>
                            <div>Sub: ETB {(o.subtotal || 0).toLocaleString()}</div>
                            <div style={{ color: 'var(--text-muted)' }}>VAT: ETB {(o.taxAmount || 0).toLocaleString()}</div>
                          </td>

                          <td style={{ ...tdStyle, color: '#10b981', fontWeight: 800, fontSize: '0.9rem' }}>
                            ETB {(o.totalAmount || 0).toLocaleString()}
                          </td>

                          <td style={tdStyle}>
                            <Badge status={o.status} />
                          </td>

                          <td style={{ ...tdStyle, textAlign: 'right' }}>
                            <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                              {!isAccountant && o.status === 'DRAFT' && (
                                <button
                                  onClick={() => handleSubmitDraft(o.id)}
                                  title="Submit to General Manager for Approval"
                                  style={{
                                    padding: '5px 10px',
                                    background: 'rgba(99,102,241,0.15)',
                                    border: '1px solid #6366f1',
                                    borderRadius: 6,
                                    color: '#818cf8',
                                    fontSize: 11,
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Submit
                                </button>
                              )}

                              {!isAccountant && o.status === 'PENDING_APPROVAL' && (
                                <button
                                  onClick={() => openReviewModal(o)}
                                  title="Manager Review & Reservation"
                                  style={{
                                    padding: '5px 12px',
                                    background: 'rgba(245,158,11,0.2)',
                                    border: '1px solid #f59e0b',
                                    borderRadius: 6,
                                    color: '#f59e0b',
                                    fontSize: 11,
                                    fontWeight: 800,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Review
                                </button>
                              )}

                              <button
                                onClick={() => openDetailModal(o)}
                                title="Inspect Order Details & Financial Context"
                                style={{
                                  padding: '5px 8px',
                                  background: 'rgba(255,255,255,0.06)',
                                  border: '1px solid rgba(255,255,255,0.1)',
                                  borderRadius: 6,
                                  color: 'var(--text-secondary)',
                                  fontSize: 11,
                                  cursor: 'pointer',
                                }}
                              >
                                Details
                              </button>

                              {!isAccountant && o.status !== 'CANCELLED' && o.status !== 'REJECTED' && o.status !== 'DELIVERED' && (
                                <button
                                  onClick={() => startCancelOrder(o)}
                                  title="Cancel Order & Release Reservations"
                                  style={{
                                    padding: '5px 8px',
                                    background: 'rgba(239,68,68,0.1)',
                                    border: '1px solid rgba(239,68,68,0.2)',
                                    borderRadius: 6,
                                    color: '#ef4444',
                                    fontSize: 11,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Cancel
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: FINISHED GOODS STOCK CATALOG */}
      {activeTab === 'finished_goods' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card" style={{ padding: '1rem', background: 'rgba(6,182,212,0.04)', borderLeft: '4px solid #06b6d4' }}>
            <div style={{ fontWeight: 700, color: '#06b6d4', fontSize: 14 }}>
              📦 Warehouse Finished Goods Catalog (WH-FINISHED)
            </div>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
              Live inventory of packaged coffee ready for commercial fulfillment. Sales orders can be created directly from available packaged stock.
            </p>
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              {finishedGoodsStock.length === 0 ? (
                <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  No packaged finished goods in warehouse WH-FINISHED yet. Complete a packaging job first.
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Finished Lot No</th>
                      <th style={thStyle}>Product Form</th>
                      <th style={thStyle}>Origin</th>
                      <th style={thStyle}>Roast Level</th>
                      <th style={thStyle}>Package Size</th>
                      <th style={thStyle}>Total Bags</th>
                      <th style={thStyle}>Available Bags</th>
                      <th style={thStyle}>Reserved Bags</th>
                      <th style={thStyle}>Warehouse</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {finishedGoodsStock.map((lot) => {
                      const avail = lot.availablePackages ?? (lot.packageCount ? lot.packageCount - (lot.reservedPackages || 0) : 0);
                      const isGround = lot.productForm === 'GROUND';

                      return (
                        <tr key={lot.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                          <td style={{ ...tdStyle, color: '#06b6d4', fontWeight: 800, fontFamily: 'monospace' }}>
                            {lot.lotNumber}
                          </td>

                          <td style={tdStyle}>
                            <span
                              style={{
                                padding: '3px 8px',
                                borderRadius: 6,
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                background: isGround ? 'rgba(168,85,247,0.15)' : 'rgba(245,158,11,0.15)',
                                color: isGround ? '#a855f7' : '#f59e0b',
                              }}
                            >
                              {lot.productForm || 'WHOLE_BEAN'}
                            </span>
                          </td>

                          <td style={{ ...tdStyle, fontWeight: 700, color: 'var(--text-primary)' }}>
                            {lot.origin || lot.coffee_origins?.name || 'Ethiopian Origin'}
                          </td>

                          <td style={tdStyle}>
                            <span style={{ fontWeight: 600 }}>{lot.roastLevel || 'MEDIUM'}</span>
                          </td>

                          <td style={tdStyle}>{lot.packageSize || lot.package_sizes?.name || '1kg'}</td>

                          <td style={{ ...tdStyle, fontWeight: 700 }}>{lot.packageCount || 0}</td>

                          <td style={{ ...tdStyle, color: avail > 0 ? '#10b981' : '#ef4444', fontWeight: 800 }}>
                            {avail} bags
                          </td>

                          <td style={{ ...tdStyle, color: '#f59e0b', fontWeight: 700 }}>
                            {lot.reservedPackages || (lot.packageCount ? lot.packageCount - avail : 0)}
                          </td>

                          <td style={tdStyle}>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              {lot.warehouse || 'WH-FINISHED'}
                            </span>
                          </td>

                          <td style={{ ...tdStyle, textAlign: 'right' }}>
                            <button
                              onClick={() => prefillOrderFromStock(lot)}
                              disabled={avail <= 0}
                              style={{
                                padding: '6px 12px',
                                background: avail > 0 ? 'rgba(99,102,241,0.15)' : 'rgba(255,255,255,0.05)',
                                border: avail > 0 ? '1px solid #6366f1' : '1px solid rgba(255,255,255,0.1)',
                                borderRadius: 6,
                                color: avail > 0 ? '#818cf8' : 'var(--text-muted)',
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: avail > 0 ? 'pointer' : 'not-allowed',
                              }}
                            >
                              + Order This
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: COMMERCIAL CLIENTS DIRECTORY */}
      {activeTab === 'customers' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Customer ID</th>
                    <th style={thStyle}>Client Name</th>
                    <th style={thStyle}>Contact Person</th>
                    <th style={thStyle}>Phone & Email</th>
                    <th style={thStyle}>City & Address</th>
                    <th style={thStyle}>Credit Limit</th>
                    <th style={thStyle}>Payment Terms</th>
                    <th style={thStyle}>Status</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c) => (
                    <tr key={c.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                      <td style={{ ...tdStyle, color: '#6366f1', fontWeight: 800, fontFamily: 'monospace' }}>
                        {c.customerId}
                      </td>
                      <td style={{ ...tdStyle, fontWeight: 700, color: 'var(--text-primary)' }}>{c.name}</td>
                      <td style={tdStyle}>{c.contactPerson || '—'}</td>
                      <td style={tdStyle}>
                        <div>{c.phone}</div>
                        {c.email && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{c.email}</div>}
                      </td>
                      <td style={tdStyle}>{c.city || 'Addis Ababa'}</td>
                      <td style={{ ...tdStyle, color: '#f59e0b', fontWeight: 700 }}>
                        ETB {(c.creditLimit || 0).toLocaleString()}
                      </td>
                      <td style={tdStyle}>{c.paymentTermsDays || 30} days</td>
                      <td style={tdStyle}>
                        <Badge status={c.creditStatus || 'ACTIVE'} />
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>
                        <button
                          onClick={() => {
                            setOrderForm((p) => ({
                              ...p,
                              customerId: c.id,
                              deliveryAddress: c.address || '',
                              paymentTerms: `NET_${c.paymentTermsDays || 30}`,
                            }));
                            setActiveTab('orders');
                            setOpenCreate(true);
                          }}
                          style={{
                            padding: '6px 12px',
                            background: 'rgba(99,102,241,0.15)',
                            border: '1px solid #6366f1',
                            borderRadius: 6,
                            color: '#818cf8',
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          + New Order
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: NEW SALES ORDER (MULTI-LINE BUILDER + LIVE 15% VAT) */}
      <Modal open={openCreate} onClose={() => { setOpenCreate(false); resetCreateForm(); }} title="Create Commercial Sales Order" icon="📋" width={820}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {errorMsg && (
            <div style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', color: '#ef4444', fontSize: 13 }}>
              ⚠️ {errorMsg}
            </div>
          )}

          {/* Section 1: Customer & Delivery Details */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
            <div className="modal-field">
              <label className="modal-label">Commercial Customer *</label>
              <select
                className="modal-input modal-select"
                required
                value={orderForm.customerId}
                onChange={(e) => {
                  const val = e.target.value;
                  const c = customers.find((cust) => cust.id === val);
                  setOrderForm((p) => ({
                    ...p,
                    customerId: val,
                    deliveryAddress: c?.address || p.deliveryAddress,
                    paymentTerms: c?.paymentTermsDays ? `NET_${c.paymentTermsDays}` : p.paymentTerms,
                  }));
                }}
              >
                <option value="">— Select Customer —</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.customerId}) · Credit: ETB {(c.creditLimit || 0).toLocaleString()}
                  </option>
                ))}
              </select>
            </div>

            <div className="modal-field">
              <label className="modal-label">Requested Delivery Date</label>
              <input
                className="modal-input"
                type="date"
                value={orderForm.deliveryDate}
                onChange={(e) => setOrderForm((p) => ({ ...p, deliveryDate: e.target.value }))}
              />
            </div>

            <div className="modal-field">
              <label className="modal-label">Commercial Payment Terms</label>
              <select
                className="modal-input modal-select"
                value={orderForm.paymentTerms}
                onChange={(e) => setOrderForm((p) => ({ ...p, paymentTerms: e.target.value }))}
              >
                <option value="NET_15">NET 15 Days</option>
                <option value="NET_30">NET 30 Days (Standard Commercial)</option>
                <option value="NET_45">NET 45 Days</option>
                <option value="NET_60">NET 60 Days</option>
                <option value="COD">Cash on Delivery (COD)</option>
                <option value="ADVANCE">100% Advance Payment</option>
              </select>
            </div>

            <div className="modal-field">
              <label className="modal-label">Delivery Address / Destination</label>
              <input
                className="modal-input"
                value={orderForm.deliveryAddress}
                onChange={(e) => setOrderForm((p) => ({ ...p, deliveryAddress: e.target.value }))}
                placeholder="e.g. Bole Sub-City, Road 4, Addis Ababa"
              />
            </div>
          </div>

          {/* Section 2: Multi-Line Product Builder */}
          <div style={{ background: 'rgba(255,255,255,0.02)', padding: '14px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.06)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <span>📦</span> ORDERED PRODUCTS (WHOLE BEAN & GROUND)
              </div>
              <button
                type="button"
                onClick={addLineItem}
                style={{
                  padding: '5px 12px',
                  background: 'rgba(99,102,241,0.15)',
                  border: '1px solid #6366f1',
                  borderRadius: 6,
                  color: '#818cf8',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                + Add Another Product
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {lineItems.map((line, idx) => {
                const lineTotal = (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0);

                return (
                  <div
                    key={idx}
                    style={{
                      padding: 12,
                      background: 'rgba(0,0,0,0.2)',
                      borderRadius: 8,
                      border: '1px solid rgba(255,255,255,0.05)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                        LINE ITEM #{idx + 1}
                      </span>
                      {lineItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLineItem(idx)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#ef4444',
                            fontSize: 12,
                            cursor: 'pointer',
                            fontWeight: 700,
                          }}
                        >
                          ✕ Remove
                        </button>
                      )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
                      {/* Product Form */}
                      <div>
                        <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>Product Form</label>
                        <select
                          className="modal-input modal-select"
                          value={line.productForm}
                          onChange={(e) => updateLineItem(idx, 'productForm', e.target.value)}
                          style={{ padding: '7px 8px', fontSize: 12 }}
                        >
                          <option value="WHOLE_BEAN">Whole Bean</option>
                          <option value="GROUND">Ground Coffee</option>
                        </select>
                      </div>

                      {/* Origin */}
                      <div>
                        <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>Origin</label>
                        <select
                          className="modal-input modal-select"
                          value={line.originId}
                          onChange={(e) => updateLineItem(idx, 'originId', e.target.value)}
                          style={{ padding: '7px 8px', fontSize: 12 }}
                        >
                          {origins.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Roast Level */}
                      <div>
                        <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>Roast Level</label>
                        <select
                          className="modal-input modal-select"
                          value={line.roastLevel}
                          onChange={(e) => updateLineItem(idx, 'roastLevel', e.target.value)}
                          style={{ padding: '7px 8px', fontSize: 12 }}
                        >
                          {ROAST_LEVELS.map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Package Size */}
                      <div>
                        <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>Package Size</label>
                        <select
                          className="modal-input modal-select"
                          value={line.packageSizeId}
                          onChange={(e) => updateLineItem(idx, 'packageSizeId', e.target.value)}
                          style={{ padding: '7px 8px', fontSize: 12 }}
                        >
                          {packageSizes.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.weightKg ? `${p.weightKg}kg` : `${p.weightGrams}g`})
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Quantity */}
                      <div>
                        <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>Bags Qty</label>
                        <input
                          className="modal-input"
                          type="number"
                          min={1}
                          value={line.quantity}
                          onChange={(e) => updateLineItem(idx, 'quantity', Math.max(1, parseInt(e.target.value, 10) || 1))}
                          style={{ padding: '7px 8px', fontSize: 12 }}
                        />
                      </div>

                      {/* Unit Price */}
                      <div>
                        <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>Unit Price (ETB)</label>
                        <input
                          className="modal-input"
                          type="number"
                          min={0}
                          step={10}
                          value={line.unitPrice}
                          onChange={(e) => updateLineItem(idx, 'unitPrice', parseFloat(e.target.value) || 0)}
                          style={{ padding: '7px 8px', fontSize: 12 }}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', fontSize: 12, fontWeight: 700, color: '#818cf8', paddingTop: 4 }}>
                      Line Total: ETB {lineTotal.toLocaleString()}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 3: Notes & Instructions */}
          <div className="modal-field">
            <label className="modal-label">Customer Instructions & Delivery Notes</label>
            <textarea
              className="modal-input"
              value={orderForm.customerInstructions}
              onChange={(e) => setOrderForm((p) => ({ ...p, customerInstructions: e.target.value }))}
              rows={2}
              placeholder="e.g. Call storekeeper on delivery, package in protective cartons..."
            />
          </div>

          {/* Section 4: Authoritative 15% VAT & Financial Breakdown */}
          <div style={{ padding: '14px 18px', background: 'rgba(99,102,241,0.06)', borderRadius: 10, border: '1px solid rgba(99,102,241,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>
              <span>Commercial Subtotal (Excl. VAT):</span>
              <strong style={{ color: 'var(--text-primary)' }}>ETB {subtotal.toLocaleString()}</strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>
              <span>Ethiopian Commercial VAT (15% Authoritative):</span>
              <strong style={{ color: '#f59e0b' }}>ETB {vatAmount.toLocaleString()}</strong>
            </div>

            <div style={{ height: 1, background: 'rgba(255,255,255,0.08)', margin: '8px 0' }} />

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 16, fontWeight: 900 }}>
              <span style={{ color: 'var(--text-primary)' }}>Grand Total Payable (ETB):</span>
              <span style={{ color: '#10b981' }}>ETB {grandTotal.toLocaleString()}</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
            <button
              type="button"
              onClick={() => { setOpenCreate(false); resetCreateForm(); }}
              style={{
                padding: '10px 18px',
                background: 'transparent',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 8,
                color: 'var(--text-secondary)',
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => submitCreateOrder(false)}
              style={{
                padding: '10px 18px',
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.15)',
                borderRadius: 8,
                color: 'var(--text-primary)',
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              {saving ? 'Saving...' : '💾 Save as Draft'}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => submitCreateOrder(true)}
              style={{
                padding: '10px 24px',
                background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                border: 'none',
                borderRadius: 8,
                color: '#fff',
                fontWeight: 800,
                fontSize: 13,
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(99,102,241,0.3)',
              }}
            >
              {saving ? 'Submitting...' : '🚀 Submit for Manager Approval'}
            </button>
          </div>
        </div>
      </Modal>

      {/* MODAL 2: MANAGER REVIEW & APPROVAL (FEASIBILITY & FIFO RESERVATION) */}
      <Modal open={openReview} onClose={() => { setOpenReview(false); setSelectedOrder(null); }} title={`Manager Review: ${selectedOrder?.orderNo || ''}`} icon="⏳" width={780}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {errorMsg && (
            <div style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', color: '#ef4444', fontSize: 13 }}>
              ⚠️ {errorMsg}
            </div>
          )}

          {/* Order Header Summary */}
          <div style={{ padding: '14px 18px', background: 'rgba(255,255,255,0.03)', borderRadius: 8, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, fontSize: 13 }}>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Customer: </span>
              <strong>{selectedOrder?.customers?.name || selectedOrder?.customer?.name || '—'}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Terms: </span>
              <strong>{selectedOrder?.paymentTerms || 'NET_30'}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Total Payable: </span>
              <strong style={{ color: '#10b981' }}>ETB {(selectedOrder?.totalAmount || 0).toLocaleString()}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Delivery Date: </span>
              <strong>{selectedOrder?.deliveryDate ? new Date(selectedOrder.deliveryDate).toLocaleDateString() : '—'}</strong>
            </div>
          </div>

          {/* Line-by-Line Stock Feasibility Analysis */}
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
              📊 Finished Goods Stock Feasibility in WH-FINISHED
            </div>

            {orderFeasibility ? (
              <div style={{ border: '1px solid rgba(255,255,255,0.06)', borderRadius: 8, overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ background: 'rgba(255,255,255,0.02)' }}>
                      <th style={thStyle}>Product</th>
                      <th style={thStyle}>Ordered</th>
                      <th style={thStyle}>Available Stock</th>
                      <th style={thStyle}>Feasibility</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orderFeasibility.lines?.map((line: any, idx: number) => (
                      <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={tdStyle}>
                          <div style={{ fontWeight: 600 }}>{line.productDescription || `${line.origin} ${line.roastLevel}`}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            Form: {line.productForm} · Size: {line.packageSize}
                          </div>
                        </td>
                        <td style={{ ...tdStyle, fontWeight: 700 }}>{line.orderedQuantity} bags</td>
                        <td style={{ ...tdStyle, color: line.availableStock >= line.orderedQuantity ? '#10b981' : '#ef4444', fontWeight: 800 }}>
                          {line.availableStock} bags
                        </td>
                        <td style={tdStyle}>
                          {line.isFeasible ? (
                            <span style={{ padding: '3px 8px', borderRadius: 6, background: 'rgba(16,185,129,0.15)', color: '#10b981', fontSize: 11, fontWeight: 700 }}>
                              ✓ IN STOCK
                            </span>
                          ) : (
                            <span style={{ padding: '3px 8px', borderRadius: 6, background: 'rgba(239,68,68,0.15)', color: '#ef4444', fontSize: 11, fontWeight: 700 }}>
                              ⚠️ SHORTAGE ({line.orderedQuantity - line.availableStock} bags needed)
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                Checking stock feasibility in WH-FINISHED...
              </div>
            )}
          </div>

          {/* Decision Section */}
          {!isRejecting ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="checkbox"
                  id="autoReserve"
                  checked={autoReserve}
                  onChange={(e) => setAutoReserve(e.target.checked)}
                />
                <label htmlFor="autoReserve" style={{ fontSize: 13, color: 'var(--text-secondary)', cursor: 'pointer' }}>
                  <strong>Atomically reserve finished goods stock (FIFO)</strong> upon approval
                </label>
              </div>

              <div className="modal-field">
                <label className="modal-label">Manager Approval Notes (Optional)</label>
                <input
                  className="modal-input"
                  value={managerNotes}
                  onChange={(e) => setManagerNotes(e.target.value)}
                  placeholder="e.g. Approved for dispatch; commercial credit verified"
                />
              </div>

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 12 }}>
                <button
                  type="button"
                  onClick={() => setIsRejecting(true)}
                  style={{
                    padding: '10px 18px',
                    background: 'rgba(239,68,68,0.1)',
                    border: '1px solid #ef4444',
                    borderRadius: 8,
                    color: '#ef4444',
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  ✕ Reject Order
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={handleApproveOrder}
                  style={{
                    padding: '10px 24px',
                    background: 'linear-gradient(135deg, #10b981, #059669)',
                    border: 'none',
                    borderRadius: 8,
                    color: '#fff',
                    fontWeight: 800,
                    fontSize: 13,
                    cursor: 'pointer',
                    boxShadow: '0 4px 12px rgba(16,185,129,0.3)',
                  }}
                >
                  {saving ? 'Approving...' : '✓ Approve & Reserve Stock'}
                </button>
              </div>
            </div>
          ) : (
            /* Rejection Sub-section */
            <div style={{ padding: 14, background: 'rgba(239,68,68,0.06)', borderRadius: 8, border: '1px solid rgba(239,68,68,0.2)', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: '#ef4444' }}>
                ⚠️ Mandatory Order Rejection Reason
              </div>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0 }}>
                Please provide an authoritative business reason for rejecting this sales order (e.g. customer credit limit exceeded, overdue balances, pricing dispute).
              </p>

              <textarea
                className="modal-input"
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={3}
                placeholder="Enter rejection reason (mandatory)..."
              />

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setIsRejecting(false)}
                  style={{
                    padding: '8px 14px',
                    background: 'transparent',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 6,
                    color: 'var(--text-secondary)',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  Cancel Rejection
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={handleRejectOrder}
                  style={{
                    padding: '8px 18px',
                    background: '#ef4444',
                    border: 'none',
                    borderRadius: 6,
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  {saving ? 'Rejecting...' : 'Confirm Order Rejection'}
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* MODAL 3: ORDER DETAIL & ACTIVE RESERVATIONS INSPECTION */}
      <Modal open={openDetail} onClose={() => { setOpenDetail(false); setSelectedOrder(null); }} title={`Sales Order Detail: ${selectedOrder?.orderNo || ''}`} icon="🔍" width={840}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Header Summary */}
          <div style={{ padding: '14px 18px', background: 'rgba(255,255,255,0.03)', borderRadius: 8, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, fontSize: 13 }}>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Customer: </span>
              <strong>{selectedOrder?.customers?.name || selectedOrder?.customer?.name || '—'}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Status: </span>
              <Badge status={selectedOrder?.status || 'DRAFT'} />
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Payment Terms: </span>
              <strong>{selectedOrder?.paymentTerms || 'NET_30'}</strong>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Delivery Date: </span>
              <strong>{selectedOrder?.deliveryDate ? new Date(selectedOrder.deliveryDate).toLocaleDateString() : '—'}</strong>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <span style={{ color: 'var(--text-muted)' }}>Destination Address: </span>
              <strong>{selectedOrder?.deliveryAddress || '—'}</strong>
            </div>
          </div>

          {/* Audit trail / Rejection reason notice */}
          {selectedOrder?.rejectionReason && (
            <div style={{ padding: '12px 16px', background: 'rgba(239,68,68,0.1)', border: '1px solid #ef4444', borderRadius: 8 }}>
              <div style={{ fontWeight: 800, color: '#ef4444', fontSize: 13, marginBottom: 4 }}>
                🚫 ORDER REJECTED BY MANAGER
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-primary)' }}>{selectedOrder.rejectionReason}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                Rejected at: {selectedOrder.rejectedAt ? new Date(selectedOrder.rejectedAt).toLocaleString() : '—'}
              </div>
            </div>
          )}

          {/* Line Items Table */}
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
              📋 Ordered Product Lines
            </div>
            <div style={{ border: '1px solid rgba(255,255,255,0.06)', borderRadius: 8, overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: 'rgba(255,255,255,0.02)' }}>
                    <th style={thStyle}>Product Description</th>
                    <th style={thStyle}>Form</th>
                    <th style={thStyle}>Size</th>
                    <th style={thStyle}>Qty</th>
                    <th style={thStyle}>Unit Price</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder?.order_line_items?.map((li: any, idx: number) => (
                    <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                      <td style={tdStyle}>
                        <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                          {li.coffee_origins?.name || 'Ethiopian Origin'}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          Roast: {li.roastLevel}{li.packing_materials?.name ? ` · ${li.packing_materials.name}` : ''}
                        </div>
                      </td>
                      <td style={tdStyle}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: li.productForm === 'GROUND' ? '#a855f7' : '#f59e0b' }}>
                          {li.productForm || 'WHOLE_BEAN'}
                        </span>
                      </td>
                      <td style={tdStyle}>{li.package_sizes?.name || '1kg'}</td>
                      <td style={{ ...tdStyle, fontWeight: 700 }}>{li.quantity} bags</td>
                      <td style={tdStyle}>ETB {(li.unitPrice || 0).toLocaleString()}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 800, color: '#10b981' }}>
                        ETB {((li.quantity || 0) * (li.unitPrice || 0)).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pricing & VAT */}
          <div style={{ padding: '12px 16px', background: 'rgba(255,255,255,0.02)', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Subtotal: <strong>ETB {(selectedOrder?.subtotal || 0).toLocaleString()}</strong> · Commercial VAT (15%): <strong>ETB {(selectedOrder?.taxAmount || 0).toLocaleString()}</strong>
            </div>
            <div style={{ fontSize: 16, fontWeight: 900, color: '#10b981' }}>
              Total: ETB {(selectedOrder?.totalAmount || 0).toLocaleString()}
            </div>
          </div>

          {/* Financial Receivables & Delivery Status */}
          {(selectedOrder?.customer_receivables?.length > 0 || selectedOrder?.delivery_records?.length > 0) && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
              {selectedOrder?.customer_receivables?.length > 0 && (
                <div style={{ padding: '12px 14px', borderRadius: 8, background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.25)' }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#10b981', textTransform: 'uppercase', marginBottom: 6 }}>
                    💳 Invoices & Receivables
                  </div>
                  {selectedOrder.customer_receivables.map((rec: any) => (
                    <div key={rec.id} style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                      <strong>{rec.invoiceNo || 'Invoice'}</strong> · Status: <Badge status={rec.status} />
                      <div style={{ marginTop: 2 }}>
                        Total: ETB {Number(rec.totalAmount || 0).toLocaleString()} · Paid: ETB {Number(rec.paidAmount || 0).toLocaleString()} · Balance: <strong>ETB {Number(rec.balance || 0).toLocaleString()}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {selectedOrder?.delivery_records?.length > 0 && (
                <div style={{ padding: '12px 14px', borderRadius: 8, background: 'rgba(6,182,212,0.06)', border: '1px solid rgba(6,182,212,0.25)' }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#06b6d4', textTransform: 'uppercase', marginBottom: 6 }}>
                    🚚 Delivery Status
                  </div>
                  {selectedOrder.delivery_records.map((del: any) => (
                    <div key={del.id} style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      <strong>{del.deliveryNo || 'Delivery'}</strong> · <Badge status={del.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Active Finished Goods Reservations */}
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>🔒</span> ACTIVE FINISHED GOODS INVENTORY RESERVATIONS
            </div>

            {orderReservations.length === 0 ? (
              <div style={{ padding: '1.5rem', background: 'rgba(255,255,255,0.02)', borderRadius: 8, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                No active inventory reservations for this order.
              </div>
            ) : (
              <div style={{ border: '1px solid rgba(255,255,255,0.06)', borderRadius: 8, overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ background: 'rgba(255,255,255,0.02)' }}>
                      <th style={thStyle}>Reservation ID</th>
                      <th style={thStyle}>Finished Lot</th>
                      <th style={thStyle}>Product Form</th>
                      <th style={thStyle}>Reserved Packages</th>
                      <th style={thStyle}>Weight</th>
                      <th style={thStyle}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orderReservations.map((r) => (
                      <tr key={r.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={{ ...tdStyle, fontFamily: 'monospace', color: '#818cf8', fontSize: '0.75rem' }}>
                          {r.id.slice(0, 8)}...
                        </td>
                        <td style={{ ...tdStyle, fontWeight: 700, color: 'var(--text-primary)' }}>
                          {r.inventory_lots?.lotNumber || r.inventoryLotId?.slice(0, 8)}
                        </td>
                        <td style={tdStyle}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: r.inventory_lots?.productForm === 'GROUND' ? '#a855f7' : '#f59e0b' }}>
                            {r.inventory_lots?.productForm || 'WHOLE_BEAN'}
                          </span>
                        </td>
                        <td style={{ ...tdStyle, fontWeight: 800, color: '#10b981' }}>
                          {r.packageCount || 0} bags
                        </td>
                        <td style={tdStyle}>{r.reservedWeightKg} kg</td>
                        <td style={tdStyle}>
                          <Badge status={r.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* MODAL 4: CANCEL ORDER & RELEASE RESERVATIONS */}
      <Modal open={openCancel} onClose={() => { setOpenCancel(false); setSelectedOrder(null); }} title={`Cancel Order: ${selectedOrder?.orderNo || ''}`} icon="⚠️" width={540}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {errorMsg && (
            <div style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', color: '#ef4444', fontSize: 13 }}>
              ⚠️ {errorMsg}
            </div>
          )}

          <div style={{ padding: '12px 14px', background: 'rgba(239,68,68,0.08)', borderRadius: 8, border: '1px solid rgba(239,68,68,0.2)', fontSize: 13, color: 'var(--text-secondary)' }}>
            ⚠️ <strong>Warning:</strong> Cancelling this sales order will automatically release all active finished goods reservations back into available inventory in WH-FINISHED.
          </div>

          <div className="modal-field">
            <label className="modal-label">Cancellation Reason *</label>
            <textarea
              className="modal-input"
              required
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={3}
              placeholder="e.g. Customer cancelled corporate event; requested refund/credit..."
            />
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
            <button
              type="button"
              onClick={() => { setOpenCancel(false); setSelectedOrder(null); }}
              style={{
                padding: '10px 16px',
                background: 'transparent',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 8,
                color: 'var(--text-secondary)',
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              Keep Order
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={confirmCancelOrder}
              style={{
                padding: '10px 20px',
                background: '#ef4444',
                border: 'none',
                borderRadius: 8,
                color: '#fff',
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              {saving ? 'Cancelling...' : 'Confirm Cancellation'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
