import React, { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { SubmitBtn, Badge } from '../components/Modal';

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

const BIZ_TYPES = [
  { value: 'CAFE', label: 'Café' },
  { value: 'COFFEE_SHOP', label: 'Coffee Shop' },
  { value: 'HOTEL', label: 'Hotel' },
  { value: 'RESTAURANT', label: 'Restaurant' },
  { value: 'WHOLESALER', label: 'Wholesaler' },
  { value: 'DISTRIBUTOR', label: 'Distributor' },
  { value: 'RETAILER', label: 'Retailer' },
  { value: 'EXPORTER', label: 'Exporter' },
  { value: 'OTHER', label: 'Other' },
];

export default function CustomersPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [creditFilter, setCreditFilter] = useState('ALL');

  // Modals state
  const [openCreate, setOpenCreate] = useState(false);
  const [openEdit, setOpenEdit] = useState(false);
  const [openHistory, setOpenHistory] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [customerOrders, setCustomerOrders] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form state
  const initialForm = {
    name: '',
    contactPerson: '',
    businessType: 'CAFE',
    email: '',
    phone: '',
    address: '',
    city: 'Addis Ababa',
    tinNumber: '',
    creditLimit: 50000,
    paymentTermsDays: 30,
    creditStatus: 'ACTIVE',
    notes: '',
  };
  const [form, setForm] = useState(initialForm);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.get('/customers?limit=100');
      const list = Array.isArray(res.data?.data) ? res.data.data : [];
      setData(list);
    } catch (err: any) {
      console.error('Failed to load customers:', err);
      setData([]);
    } finally {
      setLoading(false);
    }
  }

  async function openHistoryModal(customer: any) {
    setSelectedCustomer(customer);
    setOpenHistory(true);
    setLoadingHistory(true);
    try {
      const res = await api.get(`/customers/${customer.id}/orders`);
      setCustomerOrders(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (err: any) {
      console.error('Failed to load order history:', err);
      setCustomerOrders([]);
    } finally {
      setLoadingHistory(false);
    }
  }

  function startEdit(customer: any) {
    setSelectedCustomer(customer);
    setForm({
      name: customer.name || '',
      contactPerson: customer.contactPerson || '',
      businessType: customer.businessType || 'CAFE',
      email: customer.email || '',
      phone: customer.phone || '',
      address: customer.address || '',
      city: customer.city || 'Addis Ababa',
      tinNumber: customer.tinNumber || '',
      creditLimit: customer.creditLimit || 50000,
      paymentTermsDays: customer.paymentTermsDays || 30,
      creditStatus: customer.creditStatus || 'ACTIVE',
      notes: customer.notes || '',
    });
    setErrorMsg(null);
    setOpenEdit(true);
  }

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      await api.post('/customers', {
        ...form,
        creditLimit: Number(form.creditLimit),
        paymentTermsDays: Number(form.paymentTermsDays),
      });
      setOpenCreate(false);
      resetForm();
      load();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message ?? 'Failed to register customer');
    } finally {
      setSaving(false);
    }
  }

  async function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCustomer) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await api.put(`/customers/${selectedCustomer.id}`, {
        ...form,
        creditLimit: Number(form.creditLimit),
        paymentTermsDays: Number(form.paymentTermsDays),
      });
      setOpenEdit(false);
      resetForm();
      load();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message ?? 'Failed to update customer');
    } finally {
      setSaving(false);
    }
  }

  function resetForm() {
    setForm(initialForm);
    setSelectedCustomer(null);
    setErrorMsg(null);
  }

  const f = (k: string, v: any) => setForm((p) => ({ ...p, [k]: v }));

  // Filtering
  const filteredData = data.filter((c) => {
    if (typeFilter !== 'ALL' && c.businessType !== typeFilter) return false;
    if (creditFilter !== 'ALL' && c.creditStatus !== creditFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchName = c.name?.toLowerCase().includes(q);
      const matchId = c.customerId?.toLowerCase().includes(q);
      const matchContact = c.contactPerson?.toLowerCase().includes(q);
      const matchPhone = c.phone?.toLowerCase().includes(q);
      const matchTin = c.tinNumber?.toLowerCase().includes(q);
      const matchCity = c.city?.toLowerCase().includes(q);
      return matchName || matchId || matchContact || matchPhone || matchTin || matchCity;
    }
    return true;
  });

  // KPI Calculations
  const totalCustomers = data.length;
  const activeCustomers = data.filter((c) => c.creditStatus === 'ACTIVE' || (!c.creditStatus && c.isActive !== false)).length;
  const onHoldCount = data.filter((c) => c.creditStatus === 'ON_HOLD' || c.creditStatus === 'SUSPENDED').length;
  const totalCreditExposure = data.reduce((s, c) => s + (c.creditLimit || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: 1400, margin: '0 auto', width: '100%' }}>
      {/* Page Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 28 }}>👥</span>
            <div>
              <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                Customer & Commercial Client Management
              </h1>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '4px 0 0' }}>
                Manage verified cafés, hotels, restaurants, credit limits, commercial terms, and order histories
              </p>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={() => {
              resetForm();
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
            <span>+</span> Register New Customer
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        <div className="card" style={{ padding: '1.2rem', borderTop: '4px solid #6366f1', background: 'rgba(99,102,241,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Total Commercial Clients
            </span>
            <span style={{ fontSize: 20 }}>🏢</span>
          </div>
          <div style={{ fontSize: 32, fontWeight: 900, color: 'var(--text-primary)', marginTop: 8 }}>{totalCustomers}</div>
          <div style={{ fontSize: 11, color: '#6366f1', marginTop: 4, fontWeight: 600 }}>Active registered accounts</div>
        </div>

        <div className="card" style={{ padding: '1.2rem', borderTop: '4px solid #10b981', background: 'rgba(16,185,129,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Good Credit Status
            </span>
            <span style={{ fontSize: 20 }}>✅</span>
          </div>
          <div style={{ fontSize: 32, fontWeight: 900, color: '#10b981', marginTop: 8 }}>{activeCustomers}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Eligible for direct sales orders</div>
        </div>

        <div className="card" style={{ padding: '1.2rem', borderTop: '4px solid #f59e0b', background: 'rgba(245,158,11,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Total Credit Exposure
            </span>
            <span style={{ fontSize: 20 }}>💳</span>
          </div>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#f59e0b', marginTop: 8 }}>
            ETB {(totalCreditExposure / 1000).toLocaleString()}K
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Cumulative authorized commercial credit</div>
        </div>

        <div className="card" style={{ padding: '1.2rem', borderTop: '4px solid #ef4444', background: 'rgba(239,68,68,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              On-Hold / Suspended
            </span>
            <span style={{ fontSize: 20 }}>⚠️</span>
          </div>
          <div style={{ fontSize: 32, fontWeight: 900, color: onHoldCount > 0 ? '#ef4444' : 'var(--text-muted)', marginTop: 8 }}>
            {onHoldCount}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Requires manager credit review</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="card" style={{ padding: '1rem', display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 12, flex: 1, minWidth: 280, flexWrap: 'wrap' }}>
          <input
            type="text"
            className="modal-input"
            placeholder="🔍 Search by name, CUST ID, phone, contact person, TIN..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ flex: 1, minWidth: 260, padding: '9px 14px', background: 'rgba(255,255,255,0.04)', borderRadius: 8 }}
          />

          <select
            className="modal-input modal-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            style={{ width: 170, padding: '9px 12px', background: 'rgba(255,255,255,0.04)', borderRadius: 8 }}
          >
            <option value="ALL">All Business Types</option>
            {BIZ_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>

          <select
            className="modal-input modal-select"
            value={creditFilter}
            onChange={(e) => setCreditFilter(e.target.value)}
            style={{ width: 170, padding: '9px 12px', background: 'rgba(255,255,255,0.04)', borderRadius: 8 }}
          >
            <option value="ALL">All Credit Statuses</option>
            <option value="ACTIVE">Active / Approved</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>

        <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
          Showing {filteredData.length} of {totalCustomers} customers
        </div>
      </div>

      {/* Customers Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          {loading ? (
            <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: 24, marginBottom: 8 }}>⏳</div>
              Loading customer registry...
            </div>
          ) : filteredData.length === 0 ? (
            <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: 24, marginBottom: 8 }}>🔍</div>
              No matching customers found. Register a new customer above.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Customer ID</th>
                  <th style={thStyle}>Business Name & Contact</th>
                  <th style={thStyle}>Type</th>
                  <th style={thStyle}>Contact & TIN</th>
                  <th style={thStyle}>Location</th>
                  <th style={thStyle}>Credit Limit</th>
                  <th style={thStyle}>Terms</th>
                  <th style={thStyle}>Credit Status</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.map((c) => {
                  const statusColor =
                    c.creditStatus === 'ACTIVE'
                      ? { bg: 'rgba(16,185,129,0.15)', text: '#10b981' }
                      : c.creditStatus === 'ON_HOLD'
                      ? { bg: 'rgba(245,158,11,0.15)', text: '#f59e0b' }
                      : { bg: 'rgba(239,68,68,0.15)', text: '#ef4444' };

                  return (
                    <tr
                      key={c.id}
                      style={{ transition: 'background 0.15s ease' }}
                      onMouseEnter={(e) => {
                        (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.03)';
                      }}
                      onMouseLeave={(e) => {
                        (e.currentTarget as HTMLElement).style.background = 'transparent';
                      }}
                    >
                      <td style={{ ...tdStyle, color: '#6366f1', fontWeight: 800, fontFamily: 'monospace' }}>
                        {c.customerId}
                      </td>

                      <td style={tdStyle}>
                        <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.9rem' }}>{c.name}</div>
                        {c.contactPerson && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>
                            👤 {c.contactPerson}
                          </div>
                        )}
                      </td>

                      <td style={tdStyle}>
                        <span
                          style={{
                            padding: '3px 8px',
                            borderRadius: 6,
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            background: 'rgba(99,102,241,0.12)',
                            color: '#818cf8',
                            letterSpacing: '0.04em',
                          }}
                        >
                          {c.businessType?.replace(/_/g, ' ') || 'OTHER'}
                        </span>
                      </td>

                      <td style={tdStyle}>
                        <div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>📞 {c.phone}</div>
                        {c.email && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>✉️ {c.email}</div>}
                        {c.tinNumber && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                            TIN: {c.tinNumber}
                          </div>
                        )}
                      </td>

                      <td style={tdStyle}>
                        <div style={{ fontWeight: 600 }}>{c.city || 'Addis Ababa'}</div>
                        {c.address && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {c.address}
                          </div>
                        )}
                      </td>

                      <td style={{ ...tdStyle, fontWeight: 800, color: '#f59e0b' }}>
                        ETB {(c.creditLimit || 0).toLocaleString()}
                      </td>

                      <td style={tdStyle}>
                        <span style={{ fontWeight: 600 }}>{c.paymentTermsDays || 30} days</span>
                      </td>

                      <td style={tdStyle}>
                        <span
                          style={{
                            padding: '3px 10px',
                            borderRadius: 20,
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            background: statusColor.bg,
                            color: statusColor.text,
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                          }}
                        >
                          {c.creditStatus || (c.isActive !== false ? 'ACTIVE' : 'INACTIVE')}
                        </span>
                      </td>

                      <td style={{ ...tdStyle, textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                          <button
                            onClick={() => openHistoryModal(c)}
                            title="View Customer Order History"
                            style={{
                              padding: '6px 12px',
                              background: 'rgba(99,102,241,0.1)',
                              border: '1px solid rgba(99,102,241,0.25)',
                              borderRadius: 6,
                              color: '#818cf8',
                              fontSize: 12,
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            📜 Orders
                          </button>
                          <button
                            onClick={() => startEdit(c)}
                            title="Edit Customer"
                            style={{
                              padding: '6px 10px',
                              background: 'rgba(255,255,255,0.06)',
                              border: '1px solid rgba(255,255,255,0.1)',
                              borderRadius: 6,
                              color: 'var(--text-secondary)',
                              fontSize: 12,
                              cursor: 'pointer',
                            }}
                          >
                            ✏️ Edit
                          </button>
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

      {/* Modal 1: Register New Customer */}
      <Modal open={openCreate} onClose={() => { setOpenCreate(false); resetForm(); }} title="Register Commercial Customer" icon="👥" width={680}>
        <form onSubmit={submitCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {errorMsg && (
            <div style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', color: '#ef4444', fontSize: 13 }}>
              ⚠️ {errorMsg}
            </div>
          )}

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Business / Company Name *</label>
              <input
                className="modal-input"
                required
                value={form.name}
                onChange={(e) => f('name', e.target.value)}
                placeholder="e.g. Tomoca Bole Branch, Hilton Addis"
              />
            </div>
            <div className="modal-field">
              <label className="modal-label">Business Classification *</label>
              <select className="modal-input modal-select" value={form.businessType} onChange={(e) => f('businessType', e.target.value)}>
                {BIZ_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Contact Person Name</label>
              <input
                className="modal-input"
                value={form.contactPerson}
                onChange={(e) => f('contactPerson', e.target.value)}
                placeholder="e.g. Ato Yohannes Bekele"
              />
            </div>
            <div className="modal-field">
              <label className="modal-label">Official Phone Number *</label>
              <input
                className="modal-input"
                required
                value={form.phone}
                onChange={(e) => f('phone', e.target.value)}
                placeholder="+251 91 123 4567"
              />
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Email Address</label>
              <input
                className="modal-input"
                type="email"
                value={form.email}
                onChange={(e) => f('email', e.target.value)}
                placeholder="orders@cafe.et"
              />
            </div>
            <div className="modal-field">
              <label className="modal-label">TIN Number (Tax Identification)</label>
              <input
                className="modal-input"
                value={form.tinNumber}
                onChange={(e) => f('tinNumber', e.target.value)}
                placeholder="e.g. 0012345678"
              />
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">City</label>
              <input
                className="modal-input"
                value={form.city}
                onChange={(e) => f('city', e.target.value)}
                placeholder="Addis Ababa"
              />
            </div>
            <div className="modal-field">
              <label className="modal-label">Delivery Street Address</label>
              <input
                className="modal-input"
                value={form.address}
                onChange={(e) => f('address', e.target.value)}
                placeholder="Bole Sub-City, Woreda 03, House 450"
              />
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Commercial Credit Limit (ETB)</label>
              <input
                className="modal-input"
                type="number"
                min={0}
                step={5000}
                value={form.creditLimit}
                onChange={(e) => f('creditLimit', e.target.value)}
              />
            </div>
            <div className="modal-field">
              <label className="modal-label">Payment Terms (Days)</label>
              <input
                className="modal-input"
                type="number"
                min={0}
                max={180}
                value={form.paymentTermsDays}
                onChange={(e) => f('paymentTermsDays', e.target.value)}
              />
            </div>
            <div className="modal-field">
              <label className="modal-label">Initial Credit Status</label>
              <select className="modal-input modal-select" value={form.creditStatus} onChange={(e) => f('creditStatus', e.target.value)}>
                <option value="ACTIVE">ACTIVE (Authorized to Order)</option>
                <option value="ON_HOLD">ON_HOLD (Credit Review Required)</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </select>
            </div>
          </div>

          <div className="modal-field">
            <label className="modal-label">Customer Specific Instructions / Notes</label>
            <textarea
              className="modal-input"
              value={form.notes}
              onChange={(e) => f('notes', e.target.value)}
              rows={2}
              style={{ resize: 'vertical' }}
              placeholder="e.g. Deliver before 10 AM, requires copy of commercial receipt with stamp..."
            />
          </div>

          <SubmitBtn loading={saving} label="Create Customer Account" onCancel={() => { setOpenCreate(false); resetForm(); }} />
        </form>
      </Modal>

      {/* Modal 2: Edit Customer */}
      <Modal open={openEdit} onClose={() => { setOpenEdit(false); resetForm(); }} title={`Edit Customer: ${selectedCustomer?.customerId || ''}`} icon="✏️" width={680}>
        <form onSubmit={submitEdit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {errorMsg && (
            <div style={{ padding: '10px 14px', borderRadius: 8, background: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', color: '#ef4444', fontSize: 13 }}>
              ⚠️ {errorMsg}
            </div>
          )}

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Business / Company Name *</label>
              <input className="modal-input" required value={form.name} onChange={(e) => f('name', e.target.value)} />
            </div>
            <div className="modal-field">
              <label className="modal-label">Business Classification *</label>
              <select className="modal-input modal-select" value={form.businessType} onChange={(e) => f('businessType', e.target.value)}>
                {BIZ_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Contact Person Name</label>
              <input className="modal-input" value={form.contactPerson} onChange={(e) => f('contactPerson', e.target.value)} />
            </div>
            <div className="modal-field">
              <label className="modal-label">Phone Number *</label>
              <input className="modal-input" required value={form.phone} onChange={(e) => f('phone', e.target.value)} />
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Email Address</label>
              <input className="modal-input" type="email" value={form.email} onChange={(e) => f('email', e.target.value)} />
            </div>
            <div className="modal-field">
              <label className="modal-label">TIN Number</label>
              <input className="modal-input" value={form.tinNumber} onChange={(e) => f('tinNumber', e.target.value)} />
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">City</label>
              <input className="modal-input" value={form.city} onChange={(e) => f('city', e.target.value)} />
            </div>
            <div className="modal-field">
              <label className="modal-label">Delivery Address</label>
              <input className="modal-input" value={form.address} onChange={(e) => f('address', e.target.value)} />
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Commercial Credit Limit (ETB)</label>
              <input className="modal-input" type="number" min={0} value={form.creditLimit} onChange={(e) => f('creditLimit', e.target.value)} />
            </div>
            <div className="modal-field">
              <label className="modal-label">Payment Terms (Days)</label>
              <input className="modal-input" type="number" min={0} value={form.paymentTermsDays} onChange={(e) => f('paymentTermsDays', e.target.value)} />
            </div>
            <div className="modal-field">
              <label className="modal-label">Credit Status</label>
              <select className="modal-input modal-select" value={form.creditStatus} onChange={(e) => f('creditStatus', e.target.value)}>
                <option value="ACTIVE">ACTIVE (Authorized to Order)</option>
                <option value="ON_HOLD">ON_HOLD (Credit Review Required)</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </select>
            </div>
          </div>

          <div className="modal-field">
            <label className="modal-label">Notes</label>
            <textarea className="modal-input" value={form.notes} onChange={(e) => f('notes', e.target.value)} rows={2} style={{ resize: 'vertical' }} />
          </div>

          <SubmitBtn loading={saving} label="Save Customer Updates" onCancel={() => { setOpenEdit(false); resetForm(); }} />
        </form>
      </Modal>

      {/* Modal 3: Customer Order History Drawer/Modal */}
      <Modal open={openHistory} onClose={() => { setOpenHistory(false); setSelectedCustomer(null); }} title={`Order History: ${selectedCustomer?.name || ''} (${selectedCustomer?.customerId || ''})`} icon="📜" width={900}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Customer Summary Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', background: 'rgba(255,255,255,0.03)', borderRadius: 8, fontSize: 13 }}>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Contact: </span>
              <strong style={{ color: 'var(--text-primary)' }}>{selectedCustomer?.contactPerson || '—'}</strong> ({selectedCustomer?.phone})
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Terms: </span>
              <strong>{selectedCustomer?.paymentTermsDays || 30} Days</strong> · Credit Limit: <strong>ETB {(selectedCustomer?.creditLimit || 0).toLocaleString()}</strong>
            </div>
          </div>

          {loadingHistory ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>⏳ Loading orders...</div>
          ) : customerOrders.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              No previous orders found for this customer.
            </div>
          ) : (
            <div style={{ maxHeight: '60vh', overflowY: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Order No</th>
                    <th style={thStyle}>Date</th>
                    <th style={thStyle}>Products Ordered</th>
                    <th style={thStyle}>Subtotal</th>
                    <th style={thStyle}>15% VAT</th>
                    <th style={thStyle}>Total (ETB)</th>
                    <th style={thStyle}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {customerOrders.map((o) => (
                    <tr key={o.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                      <td style={{ ...tdStyle, color: '#6366f1', fontWeight: 800, fontFamily: 'monospace' }}>
                        {o.orderNo}
                      </td>
                      <td style={{ ...tdStyle, fontSize: '0.75rem' }}>
                        {new Date(o.createdAt).toLocaleDateString()}
                      </td>
                      <td style={tdStyle}>
                        {o.order_line_items?.map((li: any, idx: number) => (
                          <div key={idx} style={{ fontSize: '0.75rem', marginBottom: 2 }}>
                            <span style={{ fontWeight: 700, color: '#818cf8' }}>{li.quantity}x</span>{' '}
                            {li.package_sizes?.name || '1kg'}{' '}
                            {li.coffee_origins?.name || 'Coffee'}{' '}
                            <span style={{ color: 'var(--text-muted)' }}>({li.roastLevel} · {li.productForm || 'WHOLE_BEAN'})</span>
                          </div>
                        ))}
                      </td>
                      <td style={tdStyle}>ETB {(o.subtotal || 0).toLocaleString()}</td>
                      <td style={{ ...tdStyle, color: 'var(--text-muted)' }}>ETB {(o.taxAmount || 0).toLocaleString()}</td>
                      <td style={{ ...tdStyle, color: '#10b981', fontWeight: 800 }}>
                        ETB {(o.totalAmount || 0).toLocaleString()}
                      </td>
                      <td style={tdStyle}>
                        <Badge status={o.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
