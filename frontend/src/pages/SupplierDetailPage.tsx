import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../lib/api';
import Modal from '../components/Modal';

const tabStyle = (active: boolean) => ({
  padding: '0.75rem 1.5rem',
  background: active ? 'rgba(16, 185, 129, 0.15)' : 'transparent',
  border: `1px solid ${active ? '#10b981' : 'var(--border-subtle)'}`,
  borderRadius: 8,
  color: active ? '#10b981' : 'var(--text-muted)',
  fontSize: '0.9rem',
  fontWeight: active ? 700 : 600,
  cursor: 'pointer',
  transition: 'all 0.2s ease',
});

export default function SupplierDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState('overview');
  const [evaluationModal, setEvaluationModal] = useState(false);
  const [requestModal, setRequestModal] = useState(false);

  useEffect(() => {
    if (id) load();
  }, [id]);

  async function load() {
    setLoading(true);
    try {
      const res = await api.get(`/suppliers/${id}/comprehensive`);
      setData(res.data?.data || null);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
          <div style={{ fontSize: '2rem', marginBottom: '1rem' }}>⏳</div>
          <div>Loading supplier profile...</div>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
          <div style={{ fontSize: '2rem', marginBottom: '1rem' }}>❌</div>
          <div>Supplier not found</div>
        </div>
      </div>
    );
  }

  const { supplier, stats, purchaseRequests, purchaseOrders, receivingRecords, evaluations } = data;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 250 }}>
          <button
            onClick={() => navigate('/suppliers')}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              fontSize: '0.85rem',
              fontWeight: 600,
              cursor: 'pointer',
              marginBottom: '0.5rem',
              padding: 0,
            }}
          >
            ← Back to Suppliers
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem' }}>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
              {supplier.name}
            </h1>
            <span style={{
              padding: '4px 10px',
              borderRadius: 20,
              fontSize: '0.75rem',
              fontWeight: 700,
              background: supplier.isActive ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
              color: supplier.isActive ? '#10b981' : '#ef4444',
            }}>
              {supplier.isActive ? 'ACTIVE' : 'INACTIVE'}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              <strong style={{ color: '#10b981' }}>{supplier.supplierId}</strong>
            </div>
            {supplier.region && (
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                📍 {supplier.region}
              </div>
            )}
            {supplier.totalEvaluations > 0 ? (
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ color: '#fbbf24', fontSize: '1rem' }}>★</span>
                <strong style={{ color: 'var(--text-primary)' }}>{supplier.rating.toFixed(1)}</strong>
                <span>({supplier.totalEvaluations} evaluations)</span>
              </div>
            ) : (
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                Not yet rated
              </div>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            onClick={() => setRequestModal(true)}
            style={{
              padding: '0.75rem 1.5rem',
              background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
              border: 'none',
              borderRadius: 8,
              color: '#fff',
              fontSize: '0.9rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            + New Purchase Request
          </button>
          <button
            onClick={() => setEvaluationModal(true)}
            disabled={stats.completedOrders === 0}
            style={{
              padding: '0.75rem 1.5rem',
              background: stats.completedOrders > 0 ? 'linear-gradient(135deg, #10b981, #059669)' : '#444',
              border: 'none',
              borderRadius: 8,
              color: '#fff',
              fontSize: '0.9rem',
              fontWeight: 700,
              cursor: stats.completedOrders > 0 ? 'pointer' : 'not-allowed',
            }}
          >
            ⭐ Evaluate Performance
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
        <StatsCard icon="📋" label="Purchase Requests" value={stats.totalPurchaseRequests} subValue={`${stats.pendingRequests} pending`} />
        <StatsCard icon="📦" label="Purchase Orders" value={stats.totalPurchaseOrders} subValue={`${stats.completedOrders} completed`} />
        <StatsCard icon="🚚" label="Deliveries" value={stats.totalDeliveries} />
        <StatsCard icon="💰" label="Total Value" value={`${stats.totalOrderValue.toLocaleString()} ETB`} subValue={`${stats.totalQuantityKg.toLocaleString()} kg`} />
        <StatsCard icon="⭐" label="Evaluations" value={stats.totalEvaluations} />
      </div>

      {/* Rating Summary (if rated) */}
      {supplier.totalEvaluations > 0 && (
        <div className="card" style={{ padding: '1.5rem', background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.05), rgba(5, 150, 105, 0.05))' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 1rem' }}>
            Performance Ratings
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
            <RatingDisplay label="Bean Quality" rating={supplier.avgBeanQuality} />
            <RatingDisplay label="Service" rating={supplier.avgService} />
            <RatingDisplay label="Timeliness" rating={supplier.avgTimeliness} />
            <RatingDisplay label="Overall" rating={supplier.rating} highlight />
          </div>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', borderBottom: '2px solid var(--border-subtle)', paddingBottom: '0.5rem' }}>
        {['overview', 'requests', 'orders', 'deliveries', 'evaluations'].map(t => (
          <button key={t} onClick={() => setTab(t)} style={tabStyle(tab === t)}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'overview' && <OverviewTab supplier={supplier} />}
      {tab === 'requests' && <RequestsTab requests={purchaseRequests} />}
      {tab === 'orders' && <OrdersTab orders={purchaseOrders} />}
      {tab === 'deliveries' && <DeliveriesTab deliveries={receivingRecords} />}
      {tab === 'evaluations' && <EvaluationsTab evaluations={evaluations} />}

      {/* Modals */}
      {evaluationModal && <EvaluationModal supplierId={id!} onClose={() => setEvaluationModal(false)} onSuccess={load} />}
      {requestModal && <div>Purchase Request Modal (To be implemented)</div>}
    </div>
  );
}

function StatsCard({ icon, label, value, subValue }: any) {
  return (
    <div className="card" style={{ padding: '1.25rem', textAlign: 'center' }}>
      <div style={{ fontSize: '1.75rem', marginBottom: '0.5rem' }}>{icon}</div>
      <div style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>
        {value}
      </div>
      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>{label}</div>
      {subValue && <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>{subValue}</div>}
    </div>
  );
}

function RatingDisplay({ label, rating, highlight }: any) {
  return (
    <div>
      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.5rem', fontWeight: 600 }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <div style={{ fontSize: highlight ? '2rem' : '1.5rem', fontWeight: 900, color: highlight ? '#10b981' : 'var(--text-primary)' }}>
          {rating.toFixed(1)}
        </div>
        <div style={{ color: '#fbbf24', fontSize: highlight ? '1.25rem' : '1rem' }}>
          {'★'.repeat(Math.round(rating))}{'☆'.repeat(5 - Math.round(rating))}
        </div>
      </div>
    </div>
  );
}

function OverviewTab({ supplier }: any) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
      <div className="card" style={{ padding: '1.5rem' }}>
        <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '1rem' }}>Contact Information</h3>
        <InfoRow label="Contact Person" value={supplier.contactPerson || '—'} />
        <InfoRow label="Email" value={supplier.email || '—'} />
        <InfoRow label="Phone" value={supplier.phone} />
        <InfoRow label="Address" value={supplier.address || '—'} />
      </div>
      
      <div className="card" style={{ padding: '1.5rem' }}>
        <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '1rem' }}>Business Details</h3>
        <InfoRow label="Business Type" value={supplier.businessType || '—'} />
        <InfoRow label="Registration No" value={supplier.registrationNo || '—'} />
        <InfoRow label="TIN Number" value={supplier.tinNumber || '—'} />
        <InfoRow label="Verification" value={supplier.verificationStatus} />
      </div>

      <div className="card" style={{ padding: '1.5rem' }}>
        <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '1rem' }}>Coffee Origins</h3>
        {supplier.origins && supplier.origins.length > 0 ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {supplier.origins.map((o: string) => (
              <span key={o} style={{
                padding: '4px 10px',
                background: 'rgba(16, 185, 129, 0.15)',
                border: '1px solid #10b981',
                borderRadius: 20,
                fontSize: '0.8rem',
                fontWeight: 600,
                color: '#10b981',
              }}>
                {o}
              </span>
            ))}
          </div>
        ) : (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No origins specified</div>
        )}
      </div>

      {supplier.user && (
        <div className="card" style={{ padding: '1.5rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '1rem' }}>Portal Account</h3>
          <InfoRow label="Username" value={supplier.user.email} />
          <InfoRow label="Status" value={supplier.user.status} />
          <InfoRow label="Last Login" value={supplier.user.lastLoginAt ? new Date(supplier.user.lastLoginAt).toLocaleDateString() : 'Never'} />
        </div>
      )}
    </div>
  );
}

function InfoRow({ label, value }: any) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0', borderBottom: '1px solid var(--border-subtle)' }}>
      <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{label}</span>
      <span style={{ fontSize: '0.85rem', color: 'var(--text-primary)', fontWeight: 600 }}>{value}</span>
    </div>
  );
}

function RequestsTab({ requests }: any) {
  if (!requests || requests.length === 0) {
    return <EmptyState icon="📋" message="No purchase requests yet" />;
  }

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {['Request No', 'Origin', 'Quantity', 'Price/kg', 'Status', 'Date'].map(h => (
                <th key={h} style={{ padding: '0.75rem 1rem', textAlign: 'left', fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', borderBottom: '1px solid var(--border-subtle)' }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {requests.map((r: any) => (
              <tr key={r.id}>
                <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', color: '#10b981', fontWeight: 700 }}>{r.requestNo}</td>
                <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Origin #{r.originId}</td>
                <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{r.quantityKg.toLocaleString()} kg</td>
                <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{r.estimatedPricePerKg} ETB</td>
                <td style={{ padding: '0.75rem 1rem' }}>
                  <StatusBadge status={r.supplierStatus || r.status} />
                </td>
                <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>{new Date(r.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function OrdersTab({ orders }: any) {
  if (!orders || orders.length === 0) {
    return <EmptyState icon="📦" message="No purchase orders yet" />;
  }

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {['Order No', 'Quantity', 'Price/kg', 'Total Amount', 'Status', 'Date'].map(h => (
                <th key={h} style={{ padding: '0.75rem 1rem', textAlign: 'left', fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', borderBottom: '1px solid var(--border-subtle)' }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.map((o: any) => (
              <tr key={o.id}>
                <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', color: '#10b981', fontWeight: 700 }}>{o.orderNo}</td>
                <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{o.quantityKg.toLocaleString()} kg</td>
                <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{o.agreedPricePerKg} ETB</td>
                <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', color: 'var(--text-primary)', fontWeight: 700 }}>{o.totalAmount.toLocaleString()} ETB</td>
                <td style={{ padding: '0.75rem 1rem' }}>
                  <StatusBadge status={o.status} />
                </td>
                <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>{new Date(o.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DeliveriesTab({ deliveries }: any) {
  if (!deliveries || deliveries.length === 0) {
    return <EmptyState icon="🚚" message="No deliveries yet" />;
  }

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {['GRN No', 'Received Date', 'Net Weight', 'Quality', 'Status'].map(h => (
                <th key={h} style={{ padding: '0.75rem 1rem', textAlign: 'left', fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', borderBottom: '1px solid var(--border-subtle)' }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {deliveries.map((d: any) => (
              <tr key={d.id}>
                <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', color: '#10b981', fontWeight: 700 }}>{d.grnNo}</td>
                <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{new Date(d.receivedDate).toLocaleDateString()}</td>
                <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{d.netWeightKg.toLocaleString()} kg</td>
                <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  {d.quality_inspections?.result || '—'}
                </td>
                <td style={{ padding: '0.75rem 1rem' }}>
                  <StatusBadge status={d.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function EvaluationsTab({ evaluations }: any) {
  if (!evaluations || evaluations.length === 0) {
    return <EmptyState icon="⭐" message="No evaluations submitted yet" />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {evaluations.map((e: any) => (
        <div key={e.id} className="card" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
            <div>
              <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>
                {e.purchase_order?.orderNo || e.receiving_record?.grnNo || 'Transaction'}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Evaluated by {e.evaluator.name} on {new Date(e.evaluatedAt).toLocaleDateString()}
              </div>
            </div>
            <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#10b981' }}>
              {e.overallRating.toFixed(1)} ★
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '1rem' }}>
            <EvalCategory label="Bean Quality" rating={e.beanQualityRating} />
            <EvalCategory label="Service" rating={e.serviceRating} />
            <EvalCategory label="Timeliness" rating={e.timelinessRating} />
          </div>
          {e.comments && (
            <div style={{ padding: '1rem', background: 'rgba(255,255,255,0.03)', borderRadius: 8, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              {e.comments}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function EvalCategory({ label, rating }: any) {
  return (
    <div>
      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <span style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>{rating}</span>
        <span style={{ color: '#fbbf24' }}>{'★'.repeat(rating)}{'☆'.repeat(5 - rating)}</span>
      </div>
    </div>
  );
}

function StatusBadge({ status }: any) {
  const colors: any = {
    PENDING: { bg: 'rgba(251, 191, 36, 0.15)', color: '#fbbf24' },
    ACCEPTED: { bg: 'rgba(16, 185, 129, 0.15)', color: '#10b981' },
    REJECTED: { bg: 'rgba(239, 68, 68, 0.15)', color: '#ef4444' },
    COMPLETED: { bg: 'rgba(16, 185, 129, 0.15)', color: '#10b981' },
    DRAFT: { bg: 'rgba(156, 163, 175, 0.15)', color: '#9ca3af' },
  };
  const c = colors[status] || colors.PENDING;
  return (
    <span style={{ padding: '4px 10px', borderRadius: 20, fontSize: '0.75rem', fontWeight: 700, background: c.bg, color: c.color }}>
      {status}
    </span>
  );
}

function EmptyState({ icon, message }: any) {
  return (
    <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
      <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>{icon}</div>
      <div style={{ fontSize: '1rem' }}>{message}</div>
    </div>
  );
}

function EvaluationModal({ supplierId, onClose, onSuccess }: any) {
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<any>({ orders: [], receivings: [] });
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    transactionType: 'order',
    transactionId: '',
    beanQualityRating: 5,
    serviceRating: 5,
    timelinessRating: 5,
    comments: '',
  });

  useEffect(() => {
    loadTransactions();
  }, []);

  async function loadTransactions() {
    try {
      const res = await api.get(`/suppliers/${supplierId}/evaluations/evaluatable-transactions`);
      setTransactions(res.data?.data || { orders: [], receivings: [] });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/suppliers/${supplierId}/evaluations`, {
        purchaseOrderId: form.transactionType === 'order' ? form.transactionId : undefined,
        receivingRecordId: form.transactionType === 'receiving' ? form.transactionId : undefined,
        beanQualityRating: form.beanQualityRating,
        serviceRating: form.serviceRating,
        timelinessRating: form.timelinessRating,
        comments: form.comments,
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to submit evaluation');
    } finally {
      setSaving(false);
    }
  }

  const transactionList = form.transactionType === 'order' ? transactions.orders : transactions.receivings;
  const overall = ((form.beanQualityRating + form.serviceRating + form.timelinessRating) / 3).toFixed(1);

  return (
    <Modal open={true} onClose={onClose} title="Evaluate Supplier Performance" icon="⭐" width={600}>
      {loading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Loading transactions...</div>
      ) : transactionList.length === 0 ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          <div style={{ fontSize: '2rem', marginBottom: '1rem' }}>📦</div>
          <div>No completed transactions available for evaluation</div>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {/* Transaction Selection */}
            <div className="modal-field">
              <label className="modal-label">Select Transaction *</label>
              <select
                className="modal-input modal-select"
                value={form.transactionId}
                onChange={e => setForm({ ...form, transactionId: e.target.value })}
                required
              >
                <option value="">Choose a completed transaction...</option>
                {transactionList.map((t: any) => (
                  <option key={t.id} value={t.id}>
                    {form.transactionType === 'order' ? t.orderNo : t.grnNo} - {new Date(t.createdAt || t.receivedDate).toLocaleDateString()}
                  </option>
                ))}
              </select>
            </div>

            {/* Ratings */}
            <div style={{ padding: '1.5rem', background: 'rgba(255,255,255,0.03)', borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
              <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '1.5rem' }}>
                Rate Performance (1-5 stars)
              </h4>
              
              <RatingInput
                label="Bean Quality"
                value={form.beanQualityRating}
                onChange={(v: number) => setForm({ ...form, beanQualityRating: v })}
                description="Quality of coffee supplied, consistency with specifications"
              />
              
              <RatingInput
                label="Service Quality"
                value={form.serviceRating}
                onChange={(v: number) => setForm({ ...form, serviceRating: v })}
                description="Professionalism, cooperation, reliability"
              />
              
              <RatingInput
                label="Timeliness & Communication"
                value={form.timelinessRating}
                onChange={(v: number) => setForm({ ...form, timelinessRating: v })}
                description="Prompt responses, delivery commitments"
              />

              <div style={{
                marginTop: '1.5rem',
                paddingTop: '1.5rem',
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}>
                <span style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Overall Rating:</span>
                <span style={{ fontSize: '1.75rem', fontWeight: 900, color: '#10b981' }}>{overall} ★</span>
              </div>
            </div>

            {/* Comments */}
            <div className="modal-field">
              <label className="modal-label">Comments (Optional)</label>
              <textarea
                className="modal-input"
                value={form.comments}
                onChange={e => setForm({ ...form, comments: e.target.value })}
                rows={3}
                style={{ resize: 'vertical' }}
                placeholder="Additional feedback or observations..."
              />
            </div>

            {/* Buttons */}
            <div style={{ display: 'flex', gap: '0.75rem', paddingTop: '1rem', borderTop: '1px solid var(--border-subtle)' }}>
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                style={{
                  flex: 1,
                  padding: '0.75rem',
                  background: 'transparent',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 8,
                  color: 'var(--text-secondary)',
                  fontSize: '0.9rem',
                  fontWeight: 600,
                  cursor: saving ? 'not-allowed' : 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !form.transactionId}
                style={{
                  flex: 1,
                  padding: '0.75rem',
                  background: saving || !form.transactionId ? '#666' : 'linear-gradient(135deg, #10b981, #059669)',
                  border: 'none',
                  borderRadius: 8,
                  color: '#fff',
                  fontSize: '0.9rem',
                  fontWeight: 700,
                  cursor: saving || !form.transactionId ? 'not-allowed' : 'pointer',
                }}
              >
                {saving ? 'Submitting...' : 'Submit Evaluation'}
              </button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}

function RatingInput({ label, value, onChange, description }: any) {
  return (
    <div style={{ marginBottom: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
        <div>
          <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>{label}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{description}</div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {[1, 2, 3, 4, 5].map(star => (
            <button
              key={star}
              type="button"
              onClick={() => onChange(star)}
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: '1.75rem',
                cursor: 'pointer',
                color: star <= value ? '#fbbf24' : 'rgba(255,255,255,0.2)',
                transition: 'color 0.2s ease',
              }}
            >
              ★
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
