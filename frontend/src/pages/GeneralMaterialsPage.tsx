import { useEffect, useState } from 'react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';
import Modal, { SubmitBtn } from '../components/Modal';

const CATEGORIES = [
  { value: 'PACKAGING_BAG', label: 'Packaging Bags' },
  { value: 'VALVE', label: 'Degassing Valves' },
  { value: 'LABEL_STICKER', label: 'Labels & Stickers' },
  { value: 'CARTON_BOX', label: 'Cartons & Boxes' },
  { value: 'TAPE_SEAL', label: 'Tapes & Seals' },
  { value: 'CLEANING_SUPPLY', label: 'Cleaning Supplies' },
  { value: 'FUEL_ENERGY', label: 'Fuel & Energy' },
  { value: 'MACHINE_SPARE', label: 'Machine Spares' },
  { value: 'OFFICE_CONSUMABLE', label: 'Office & Lab Consumables' },
  { value: 'OTHER', label: 'Other Materials' },
];

export default function GeneralMaterialsPage() {
  const user = useAuthStore((s) => s.user);
  const role = user?.role || '';
  const isManager = ['GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ADMIN'].includes(role);
  const canSubmitPurchase = ['ACCOUNTANT', 'GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ADMIN'].includes(role);
  const canConsume = ['STORE_KEEPER', 'INVENTORY_MANAGER', 'PACKAGING_OPERATOR', 'GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'ADMIN'].includes(role);

  const [tab, setTab] = useState<'inventory' | 'purchases' | 'movements'>('inventory');
  const [summary, setSummary] = useState<any>(null);
  const [materials, setMaterials] = useState<any[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [bankAccounts, setBankAccounts] = useState<any[]>([]);
  const [packingMaterials, setPackingMaterials] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  // Modals
  const [openMatModal, setOpenMatModal] = useState(false);
  const [matForm, setMatForm] = useState({
    name: '',
    category: 'PACKAGING_BAG',
    unitOfMeasure: 'pcs',
    reorderThreshold: '50',
    storageLocation: '',
    packingMaterialId: '',
  });

  const [openPurModal, setOpenPurModal] = useState(false);
  const [purForm, setPurForm] = useState({
    materialId: '',
    supplierId: '',
    supplierName: '',
    quantity: '',
    unitCost: '',
    purchaseDate: new Date().toISOString().split('T')[0],
    invoiceNo: '',
    paymentStatus: 'UNPAID',
    paymentMethod: 'BANK_TRANSFER',
    bankAccountId: '',
    notes: '',
  });
  const [purFile, setPurFile] = useState<File | null>(null);

  const [openConsumeModal, setOpenConsumeModal] = useState(false);
  const [selectedMat, setSelectedMat] = useState<any>(null);
  const [consumeForm, setConsumeForm] = useState({ quantity: '', reference: '', notes: '' });

  const [rejectModal, setRejectModal] = useState<{ id: string; mode: 'reject' | 'return'; purchaseNo: string } | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    loadAll();
  }, [categoryFilter, statusFilter]);

  async function loadAll() {
    setLoading(true);
    try {
      const [rSum, rMats, rPur, rMov, rSup, rBanks, rPkg] = await Promise.all([
        api.get('/general-materials/summary').catch(() => ({ data: { data: null } })),
        api.get(`/general-materials?${categoryFilter ? `category=${categoryFilter}&` : ''}${search ? `search=${encodeURIComponent(search)}` : ''}`).catch(() => ({ data: { data: [] } })),
        api.get(`/general-materials/purchases?limit=100${statusFilter ? `&status=${statusFilter}` : ''}`).catch(() => ({ data: { data: { data: [] } } })),
        api.get('/general-materials/movements?limit=100').catch(() => ({ data: { data: { data: [] } } })),
        api.get('/suppliers?limit=100').catch(() => ({ data: { data: [] } })),
        api.get('/banking/accounts').catch(() => ({ data: { data: [] } })),
        api.get('/packaging/materials').catch(() => ({ data: { data: [] } })),
      ]);
      setSummary(rSum.data?.data || null);
      setMaterials(Array.isArray(rMats.data?.data) ? rMats.data.data : []);
      const pList = Array.isArray(rPur.data?.data?.data) ? rPur.data.data.data : Array.isArray(rPur.data?.data) ? rPur.data.data : [];
      setPurchases(pList);
      const mList = Array.isArray(rMov.data?.data?.data) ? rMov.data.data.data : Array.isArray(rMov.data?.data) ? rMov.data.data : [];
      setMovements(mList);
      const supList = Array.isArray(rSup.data?.data?.data) ? rSup.data.data.data : Array.isArray(rSup.data?.data) ? rSup.data.data : [];
      setSuppliers(supList);
      const banks = Array.isArray(rBanks.data?.data) ? rBanks.data.data : [];
      setBankAccounts(banks);
      const pkgList = Array.isArray(rPkg.data?.data) ? rPkg.data.data : [];
      setPackingMaterials(pkgList);
      if (banks.length > 0 && !purForm.bankAccountId) {
        setPurForm((f) => ({ ...f, bankAccountId: banks[0].id }));
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateMaterial(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      await api.post('/general-materials', {
        name: matForm.name,
        category: matForm.category,
        unitOfMeasure: matForm.unitOfMeasure,
        reorderThreshold: parseFloat(matForm.reorderThreshold || '0'),
        storageLocation: matForm.storageLocation || undefined,
        packingMaterialId: matForm.packingMaterialId || undefined,
      });
      setOpenMatModal(false);
      setMatForm({ name: '', category: 'PACKAGING_BAG', unitOfMeasure: 'pcs', reorderThreshold: '50', storageLocation: '', packingMaterialId: '' });
      loadAll();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Failed to create material');
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitPurchase(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const fd = new FormData();
      fd.append('materialId', purForm.materialId);
      if (purForm.supplierId) fd.append('supplierId', purForm.supplierId);
      if (purForm.supplierName) fd.append('supplierName', purForm.supplierName);
      fd.append('quantity', purForm.quantity);
      fd.append('unitCost', purForm.unitCost);
      fd.append('purchaseDate', purForm.purchaseDate);
      if (purForm.invoiceNo) fd.append('invoiceNo', purForm.invoiceNo);
      fd.append('paymentStatus', purForm.paymentStatus);
      if (purForm.paymentMethod) fd.append('paymentMethod', purForm.paymentMethod);
      if (purForm.paymentStatus === 'PAID' && purForm.bankAccountId) fd.append('bankAccountId', purForm.bankAccountId);
      if (purForm.notes) fd.append('notes', purForm.notes);
      if (purFile) fd.append('document', purFile);

      await api.post('/general-materials/purchases', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setOpenPurModal(false);
      setPurFile(null);
      setPurForm((f) => ({ ...f, quantity: '', unitCost: '', invoiceNo: '', notes: '' }));
      setTab('purchases');
      loadAll();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Failed to submit material purchase');
    } finally {
      setSaving(false);
    }
  }

  async function handleApprovePurchase(id: string) {
    try {
      await api.post(`/general-materials/purchases/${id}/approve`);
      loadAll();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Approval failed');
    }
  }

  async function handleRejectOrReturn(e: React.FormEvent) {
    e.preventDefault();
    if (!rejectModal) return;
    setSaving(true);
    try {
      await api.post(`/general-materials/purchases/${rejectModal.id}/${rejectModal.mode}`, { reason: rejectReason });
      setRejectModal(null);
      setRejectReason('');
      loadAll();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Action failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleConsume(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedMat) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await api.post(`/general-materials/${selectedMat.id}/consume`, {
        quantity: parseFloat(consumeForm.quantity),
        reference: consumeForm.reference || undefined,
        notes: consumeForm.notes || undefined,
      });
      setOpenConsumeModal(false);
      setSelectedMat(null);
      setConsumeForm({ quantity: '', reference: '', notes: '' });
      loadAll();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Failed to record consumption');
    } finally {
      setSaving(false);
    }
  }

  const thStyle: React.CSSProperties = { padding: '12px 14px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', borderBottom: '1px solid var(--border-subtle)' };
  const tdStyle: React.CSSProperties = { padding: '12px 14px', fontSize: 13 };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800 }}>📦 General Materials &amp; Consumables</h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
            Non-coffee raw materials, packaging supplies, accountant purchase submission, manager approval &amp; stock consumption
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {canSubmitPurchase && (
            <>
              <button
                onClick={() => { setErrorMsg(null); setOpenMatModal(true); }}
                style={{ padding: '9px 14px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.04)', color: 'var(--text-primary)', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}
              >
                + New Material SKU
              </button>
              <button
                onClick={() => {
                  setErrorMsg(null);
                  if (materials.length > 0 && !purForm.materialId) {
                    setPurForm((f) => ({ ...f, materialId: materials[0].id }));
                  }
                  setOpenPurModal(true);
                }}
                style={{ padding: '9px 16px', borderRadius: 8, border: 'none', background: 'linear-gradient(135deg, #6366f1, #4f46e5)', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}
              >
                🧾 Record Material Purchase
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '1rem' }}>
        <div className="card" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Material SKUs</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: 4 }}>{summary?.totalMaterials ?? materials.length}</div>
        </div>
        <div className="card" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#f59e0b', textTransform: 'uppercase' }}>Pending Manager Approval</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#f59e0b', marginTop: 4 }}>{summary?.pendingApprovals ?? 0}</div>
        </div>
        <div className="card" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#ef4444', textTransform: 'uppercase' }}>Low Stock Alerts</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#ef4444', marginTop: 4 }}>{summary?.lowStockCount ?? 0}</div>
        </div>
        <div className="card" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#10b981', textTransform: 'uppercase' }}>Stock Valuation</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#10b981', marginTop: 4 }}>
            ETB {Number(summary?.totalInventoryValue ?? 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid var(--border-subtle)', paddingBottom: 8 }}>
        {[
          { id: 'inventory', label: `📦 Material Inventory (${materials.length})` },
          { id: 'purchases', label: `🧾 Purchases & Approval Queue (${purchases.length})` },
          { id: 'movements', label: `🔄 Consumption & Stock Movements (${movements.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: tab === t.id ? '1px solid #6366f1' : '1px solid transparent',
              background: tab === t.id ? 'rgba(99,102,241,0.15)' : 'transparent',
              color: tab === t.id ? '#818cf8' : 'var(--text-muted)',
              fontWeight: 700,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: INVENTORY */}
      {tab === 'inventory' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input
              className="modal-input"
              placeholder="🔍 Search material name or SKU..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadAll()}
              style={{ flex: 1, minWidth: 220 }}
            />
            <select className="modal-input modal-select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} style={{ width: 210 }}>
              <option value="">All Categories</option>
              {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>SKU</th>
                  <th style={thStyle}>Material Name</th>
                  <th style={thStyle}>Category</th>
                  <th style={thStyle}>Received</th>
                  <th style={thStyle}>Available</th>
                  <th style={thStyle}>Consumed</th>
                  <th style={thStyle}>Avg Unit Cost</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={8} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Loading materials...</td></tr>
                ) : materials.length === 0 ? (
                  <tr><td colSpan={8} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>No materials registered yet.</td></tr>
                ) : materials.map((m) => {
                  const isLow = Number(m.quantityAvailable) <= Number(m.reorderThreshold);
                  return (
                    <tr key={m.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                      <td style={{ ...tdStyle, fontFamily: 'monospace', color: '#818cf8', fontWeight: 700 }}>{m.sku}</td>
                      <td style={{ ...tdStyle, fontWeight: 700 }}>
                        {m.name}
                        {m.packing_material && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Linked Packing: {m.packing_material.name}</div>}
                      </td>
                      <td style={tdStyle}>{m.category}</td>
                      <td style={tdStyle}>{Number(m.quantityReceived).toLocaleString()} {m.unitOfMeasure}</td>
                      <td style={{ ...tdStyle, fontWeight: 800, color: isLow ? '#ef4444' : '#10b981' }}>
                        {Number(m.quantityAvailable).toLocaleString()} {m.unitOfMeasure} {isLow && '⚠️'}
                      </td>
                      <td style={tdStyle}>{Number(m.quantityConsumed).toLocaleString()} {m.unitOfMeasure}</td>
                      <td style={tdStyle}>ETB {Number(m.averageUnitCost).toLocaleString('en-US', { maximumFractionDigits: 2 })}</td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>
                        {canConsume && Number(m.quantityAvailable) > 0 && (
                          <button
                            onClick={() => { setSelectedMat(m); setErrorMsg(null); setConsumeForm({ quantity: '', reference: '', notes: '' }); setOpenConsumeModal(true); }}
                            style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid #f59e0b', background: 'rgba(245,158,11,0.12)', color: '#fbbf24', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}
                          >
                            📤 Issue / Consume
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: PURCHASES & APPROVALS */}
      {tab === 'purchases' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>Material Purchase Approval Queue</span>
            <select className="modal-input modal-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ width: 200 }}>
              <option value="">All Statuses</option>
              <option value="PENDING_APPROVAL">Pending Approval</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="RETURNED">Returned</option>
            </select>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Purchase #</th>
                  <th style={thStyle}>Material</th>
                  <th style={thStyle}>Supplier / Invoice</th>
                  <th style={thStyle}>Qty</th>
                  <th style={thStyle}>Total Cost</th>
                  <th style={thStyle}>Submitted By</th>
                  <th style={thStyle}>Status</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Manager Action</th>
                </tr>
              </thead>
              <tbody>
                {purchases.length === 0 ? (
                  <tr><td colSpan={8} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>No material purchases recorded.</td></tr>
                ) : purchases.map((p) => {
                  const canApproveThis = isManager && p.status === 'PENDING_APPROVAL' && p.submittedById !== user?.id;
                  return (
                    <tr key={p.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                      <td style={{ ...tdStyle, fontFamily: 'monospace', fontWeight: 700, color: '#f59e0b' }}>{p.purchaseNo}</td>
                      <td style={{ ...tdStyle, fontWeight: 700 }}>{p.material?.name || '—'}</td>
                      <td style={{ ...tdStyle, fontSize: 12 }}>
                        <div>{p.supplier?.name || p.supplierName || 'Walk-in Supplier'}</div>
                        <div style={{ color: 'var(--text-muted)' }}>Inv: {p.invoiceNo || '—'}</div>
                      </td>
                      <td style={tdStyle}>{Number(p.quantity).toLocaleString()} {p.unitOfMeasure}</td>
                      <td style={{ ...tdStyle, fontWeight: 700 }}>ETB {Number(p.totalCost).toLocaleString()}</td>
                      <td style={{ ...tdStyle, fontSize: 12 }}>{p.submitted_by?.name || '—'}</td>
                      <td style={tdStyle}>
                        <span style={{
                          padding: '3px 8px',
                          borderRadius: 6,
                          fontSize: 11,
                          fontWeight: 700,
                          background: p.status === 'APPROVED' ? 'rgba(16,185,129,0.16)' : p.status === 'PENDING_APPROVAL' ? 'rgba(245,158,11,0.16)' : 'rgba(239,68,68,0.16)',
                          color: p.status === 'APPROVED' ? '#34d399' : p.status === 'PENDING_APPROVAL' ? '#fbbf24' : '#f87171',
                        }}>
                          {p.status}
                        </span>
                        {p.rejectionReason && <div style={{ fontSize: 11, color: '#f87171', marginTop: 3 }}>{p.rejectionReason}</div>}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>
                        {canApproveThis ? (
                          <div style={{ display: 'inline-flex', gap: 6 }}>
                            <button onClick={() => handleApprovePurchase(p.id)} style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid #10b981', background: 'rgba(16,185,129,0.15)', color: '#34d399', fontWeight: 700, fontSize: 11, cursor: 'pointer' }}>✅ Approve</button>
                            <button onClick={() => { setRejectModal({ id: p.id, mode: 'reject', purchaseNo: p.purchaseNo }); setRejectReason(''); }} style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid #ef4444', background: 'rgba(239,68,68,0.15)', color: '#f87171', fontWeight: 700, fontSize: 11, cursor: 'pointer' }}>❌ Reject</button>
                          </div>
                        ) : p.status === 'PENDING_APPROVAL' && p.submittedById === user?.id ? (
                          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Awaiting Manager</span>
                        ) : (
                          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p.approved_by?.name ? `By ${p.approved_by.name}` : '—'}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: MOVEMENTS */}
      {tab === 'movements' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Movement #</th>
                  <th style={thStyle}>Material</th>
                  <th style={thStyle}>Type</th>
                  <th style={thStyle}>Qty Change</th>
                  <th style={thStyle}>Balance After</th>
                  <th style={thStyle}>Reference</th>
                  <th style={thStyle}>Recorded By</th>
                  <th style={thStyle}>Date</th>
                </tr>
              </thead>
              <tbody>
                {movements.length === 0 ? (
                  <tr><td colSpan={8} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>No stock movements yet.</td></tr>
                ) : movements.map((mv) => (
                  <tr key={mv.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <td style={{ ...tdStyle, fontFamily: 'monospace', color: '#818cf8' }}>{mv.movementNo}</td>
                    <td style={{ ...tdStyle, fontWeight: 700 }}>{mv.material?.name}</td>
                    <td style={tdStyle}>{mv.type}</td>
                    <td style={{ ...tdStyle, fontWeight: 800, color: Number(mv.quantity) >= 0 ? '#10b981' : '#f59e0b' }}>
                      {Number(mv.quantity) >= 0 ? `+${Number(mv.quantity)}` : Number(mv.quantity)} {mv.material?.unitOfMeasure}
                    </td>
                    <td style={tdStyle}>{Number(mv.balanceAfter)} {mv.material?.unitOfMeasure}</td>
                    <td style={tdStyle}>{mv.reference || '—'}</td>
                    <td style={tdStyle}>{mv.recorded_by?.name || '—'}</td>
                    <td style={tdStyle}>{new Date(mv.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CREATE MATERIAL MODAL */}
      <Modal open={openMatModal} onClose={() => setOpenMatModal(false)} title="Register General Material SKU" icon="📦" width={540}>
        <form onSubmit={handleCreateMaterial} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {errorMsg && <div style={{ color: '#ef4444', fontSize: 13 }}>{errorMsg}</div>}
          <div className="modal-field">
            <label className="modal-label">Material Name *</label>
            <input className="modal-input" required value={matForm.name} onChange={(e) => setMatForm({ ...matForm, name: e.target.value })} placeholder="e.g. 250g Matte Valve Pouch" />
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Category *</label>
              <select className="modal-input modal-select" value={matForm.category} onChange={(e) => setMatForm({ ...matForm, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div className="modal-field">
              <label className="modal-label">Unit of Measure *</label>
              <input className="modal-input" required value={matForm.unitOfMeasure} onChange={(e) => setMatForm({ ...matForm, unitOfMeasure: e.target.value })} placeholder="pcs / rolls / boxes / liters" />
            </div>
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Reorder Threshold</label>
              <input className="modal-input" type="number" min={0} value={matForm.reorderThreshold} onChange={(e) => setMatForm({ ...matForm, reorderThreshold: e.target.value })} />
            </div>
            <div className="modal-field">
              <label className="modal-label">Storage Location</label>
              <input className="modal-input" value={matForm.storageLocation} onChange={(e) => setMatForm({ ...matForm, storageLocation: e.target.value })} placeholder="e.g. Shelf B-2" />
            </div>
          </div>
          {packingMaterials.length > 0 && (
            <div className="modal-field">
              <label className="modal-label">Link to Packaging Material (Optional)</label>
              <select className="modal-input modal-select" value={matForm.packingMaterialId} onChange={(e) => setMatForm({ ...matForm, packingMaterialId: e.target.value })}>
                <option value="">None (Standalone General Material)</option>
                {packingMaterials.map((pm: any) => <option key={pm.id} value={pm.id}>{pm.name} ({pm.sku})</option>)}
              </select>
            </div>
          )}
          <SubmitBtn loading={saving} label="Create Material SKU" onCancel={() => setOpenMatModal(false)} />
        </form>
      </Modal>

      {/* RECORD PURCHASE MODAL */}
      <Modal open={openPurModal} onClose={() => setOpenPurModal(false)} title="Record Material Purchase (Submit for Manager Approval)" icon="🧾" width={620}>
        <form onSubmit={handleSubmitPurchase} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {errorMsg && <div style={{ color: '#ef4444', fontSize: 13 }}>{errorMsg}</div>}
          <div className="modal-field">
            <label className="modal-label">Material *</label>
            <select className="modal-input modal-select" required value={purForm.materialId} onChange={(e) => setPurForm({ ...purForm, materialId: e.target.value })}>
              <option value="">Select Material...</option>
              {materials.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.sku} - {m.unitOfMeasure})</option>)}
            </select>
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Quantity *</label>
              <input className="modal-input" type="number" step="0.01" min="0.01" required value={purForm.quantity} onChange={(e) => setPurForm({ ...purForm, quantity: e.target.value })} />
            </div>
            <div className="modal-field">
              <label className="modal-label">Unit Cost (ETB) *</label>
              <input className="modal-input" type="number" step="0.01" min="0.01" required value={purForm.unitCost} onChange={(e) => setPurForm({ ...purForm, unitCost: e.target.value })} />
            </div>
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Registered Supplier</label>
              <select className="modal-input modal-select" value={purForm.supplierId} onChange={(e) => setPurForm({ ...purForm, supplierId: e.target.value })}>
                <option value="">Walk-in / Unregistered Supplier</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="modal-field">
              <label className="modal-label">Or Supplier Name</label>
              <input className="modal-input" value={purForm.supplierName} onChange={(e) => setPurForm({ ...purForm, supplierName: e.target.value })} placeholder="If not in list" />
            </div>
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Invoice / Receipt #</label>
              <input className="modal-input" value={purForm.invoiceNo} onChange={(e) => setPurForm({ ...purForm, invoiceNo: e.target.value })} placeholder="e.g. INV-2026-088" />
            </div>
            <div className="modal-field">
              <label className="modal-label">Purchase Date *</label>
              <input className="modal-input" type="date" required value={purForm.purchaseDate} onChange={(e) => setPurForm({ ...purForm, purchaseDate: e.target.value })} />
            </div>
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Payment Status</label>
              <select className="modal-input modal-select" value={purForm.paymentStatus} onChange={(e) => setPurForm({ ...purForm, paymentStatus: e.target.value })}>
                <option value="UNPAID">Unpaid / Credit</option>
                <option value="PAID">Paid (Debit Bank on Approval)</option>
              </select>
            </div>
            {purForm.paymentStatus === 'PAID' && (
              <div className="modal-field">
                <label className="modal-label">Bank Account</label>
                <select className="modal-input modal-select" value={purForm.bankAccountId} onChange={(e) => setPurForm({ ...purForm, bankAccountId: e.target.value })}>
                  {bankAccounts.map((b) => <option key={b.id} value={b.id}>{b.bankName} ({Number(b.balance).toLocaleString()})</option>)}
                </select>
              </div>
            )}
          </div>
          <div className="modal-field">
            <label className="modal-label">Invoice / Receipt Attachment (PDF/Image)</label>
            <input className="modal-input" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={(e) => setPurFile(e.target.files?.[0] || null)} />
          </div>
          <SubmitBtn loading={saving} label="Submit Purchase for Manager Approval" onCancel={() => setOpenPurModal(false)} />
        </form>
      </Modal>

      {/* CONSUME MODAL */}
      <Modal open={openConsumeModal} onClose={() => setOpenConsumeModal(false)} title={`Issue / Consume: ${selectedMat?.name || ''}`} icon="📤" width={480}>
        <form onSubmit={handleConsume} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {errorMsg && <div style={{ color: '#ef4444', fontSize: 13 }}>{errorMsg}</div>}
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Available: <strong style={{ color: '#10b981' }}>{selectedMat?.quantityAvailable} {selectedMat?.unitOfMeasure}</strong>
          </div>
          <div className="modal-field">
            <label className="modal-label">Quantity to Issue ({selectedMat?.unitOfMeasure}) *</label>
            <input className="modal-input" type="number" step="0.01" min="0.01" max={selectedMat?.quantityAvailable} required value={consumeForm.quantity} onChange={(e) => setConsumeForm({ ...consumeForm, quantity: e.target.value })} />
          </div>
          <div className="modal-field">
            <label className="modal-label">Reference (Job / Department)</label>
            <input className="modal-input" value={consumeForm.reference} onChange={(e) => setConsumeForm({ ...consumeForm, reference: e.target.value })} placeholder="e.g. PKG-2026-0001 or Roasting Dept" />
          </div>
          <div className="modal-field">
            <label className="modal-label">Notes</label>
            <input className="modal-input" value={consumeForm.notes} onChange={(e) => setConsumeForm({ ...consumeForm, notes: e.target.value })} />
          </div>
          <SubmitBtn loading={saving} label="Record Consumption" onCancel={() => setOpenConsumeModal(false)} />
        </form>
      </Modal>

      {/* REJECT MODAL */}
      <Modal open={!!rejectModal} onClose={() => setRejectModal(null)} title={`Reject Purchase ${rejectModal?.purchaseNo || ''}`} icon="❌" width={460}>
        <form onSubmit={handleRejectOrReturn} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="modal-field">
            <label className="modal-label">Reason for Rejection *</label>
            <textarea className="modal-input" rows={3} required value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Explain why this purchase is rejected..." />
          </div>
          <SubmitBtn loading={saving} label="Reject Purchase" onCancel={() => setRejectModal(null)} />
        </form>
      </Modal>
    </div>
  );
}
