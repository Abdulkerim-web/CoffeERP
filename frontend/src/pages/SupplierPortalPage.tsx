import { useEffect, useState } from 'react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';

export default function SupplierPortalPage() {
  const [portalTab, setPortalTab] = useState<'requests' | 'payments'>('requests');
  const [requests, setRequests] = useState<any[]>([]);
  const [payables, setPayables] = useState<any[]>([]);
  const [supplierPayments, setSupplierPayments] = useState<any[]>([]);
  const [paymentModal, setPaymentModal] = useState<{ mode: 'confirm' | 'dispute'; payment: any } | null>(null);
  const [paymentNote, setPaymentNote] = useState('');
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [responding, setResponding] = useState(false);
  const [modal, setModal] = useState<'accept' | 'reject' | 'counter' | null>(null);
  const [formData, setFormData] = useState<any>({});
  const user = useAuthStore(s => s.user);

  useEffect(() => {
    loadRequests();
  }, []);

  async function loadRequests() {
    setLoading(true);
    try {
      const [r, p] = await Promise.all([
        api.get('/purchasing-requests/supplier/my-requests'),
        api.get('/supplier-portal/payments').catch(() => ({ data: { data: { payables: [], payments: [] } } })),
      ]);
      setRequests(r.data?.data || []);
      setPayables(p.data?.data?.payables || []);
      setSupplierPayments(p.data?.data?.payments || []);
    } catch (err: any) {
      console.error('Error loading requests:', err);
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmPayment() {
    if (!paymentModal) return;
    setResponding(true);
    try {
      await api.post(`/supplier-portal/payments/${paymentModal.payment.id}/confirm`, {
        notes: paymentNote || undefined,
      });
      setPaymentModal(null);
      setPaymentNote('');
      loadRequests();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to confirm payment receipt');
    } finally {
      setResponding(false);
    }
  }

  async function handleDisputePayment() {
    if (!paymentModal) return;
    if (!paymentNote.trim() || paymentNote.trim().length < 5) {
      alert('Please enter a clear discrepancy reason (at least 5 characters).');
      return;
    }
    setResponding(true);
    try {
      await api.post(`/supplier-portal/payments/${paymentModal.payment.id}/dispute`, {
        reason: paymentNote.trim(),
      });
      setPaymentModal(null);
      setPaymentNote('');
      loadRequests();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to submit discrepancy report');
    } finally {
      setResponding(false);
    }
  }

  async function handleAccept() {
    if (!selectedRequest) return;
    setResponding(true);
    try {
      await api.put(`/purchasing-requests/supplier/${selectedRequest.id}/accept`, {
        notes: formData.notes || '',
      });
      setModal(null);
      setSelectedRequest(null);
      loadRequests();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to accept request');
    } finally {
      setResponding(false);
    }
  }

  async function handleReject() {
    if (!selectedRequest || !formData.reason) {
      alert('Please provide a rejection reason');
      return;
    }
    setResponding(true);
    try {
      await api.put(`/purchasing-requests/supplier/${selectedRequest.id}/reject`, {
        reason: formData.reason,
      });
      setModal(null);
      setSelectedRequest(null);
      loadRequests();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to reject request');
    } finally {
      setResponding(false);
    }
  }

  async function handleCounterpropose() {
    if (!selectedRequest) return;
    setResponding(true);
    try {
      await api.put(`/purchasing-requests/supplier/${selectedRequest.id}/counterpropose`, {
        proposedQuantityKg: parseFloat(formData.proposedQuantityKg || selectedRequest.quantityKg),
        proposedPricePerKg: parseFloat(formData.proposedPricePerKg || selectedRequest.estimatedPricePerKg),
        proposedDeliveryDate: formData.proposedDeliveryDate,
        notes: formData.notes || '',
      });
      setModal(null);
      setSelectedRequest(null);
      loadRequests();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to submit counterproposal');
    } finally {
      setResponding(false);
    }
  }

  const stats = {
    pending: requests.filter(r => r.supplierStatus === 'PENDING').length,
    accepted: requests.filter(r => r.supplierStatus === 'ACCEPTED').length,
    counterproposed: requests.filter(r => r.supplierStatus === 'COUNTERPROPOSED').length,
    rejected: requests.filter(r => r.supplierStatus === 'REJECTED').length,
  };

  if (loading) {
    return (
      <div style={{ padding:'3rem', textAlign:'center' }}>
        <div style={{ fontSize:48, marginBottom:12 }}>⏳</div>
        <div style={{ color:'var(--text-muted)' }}>Loading...</div>
      </div>
    );
  }

  return (
    <div style={{ padding:'2rem', maxWidth:1400, margin:'0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom:'1.5rem', display:'flex', justifyContent:'space-between', alignItems:'flex-end', flexWrap:'wrap', gap:16 }}>
        <div style={{ display:'flex', alignItems:'center', gap:12 }}>
          <div style={{ fontSize:32 }}>🏭</div>
          <div>
            <h1 style={{ fontSize:'2rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>
              Supplier Portal
            </h1>
            <p style={{ color:'var(--text-muted)', fontSize:15, margin:'4px 0 0' }}>
              Welcome, {user?.name} — Manage purchasing requests &amp; confirm payment receipts
            </p>
          </div>
        </div>

        <div style={{ display:'flex', gap:8 }}>
          <button
            onClick={() => setPortalTab('requests')}
            style={{
              padding:'10px 18px',
              borderRadius:8,
              border: portalTab === 'requests' ? '1px solid #f59e0b' : '1px solid rgba(255,255,255,0.1)',
              background: portalTab === 'requests' ? 'rgba(245,158,11,0.16)' : 'rgba(255,255,255,0.03)',
              color: portalTab === 'requests' ? '#fbbf24' : 'var(--text-muted)',
              fontWeight:700,
              cursor:'pointer',
            }}
          >
            📋 Purchasing Requests ({requests.length})
          </button>
          <button
            onClick={() => setPortalTab('payments')}
            style={{
              padding:'10px 18px',
              borderRadius:8,
              border: portalTab === 'payments' ? '1px solid #10b981' : '1px solid rgba(255,255,255,0.1)',
              background: portalTab === 'payments' ? 'rgba(16,185,129,0.16)' : 'rgba(255,255,255,0.03)',
              color: portalTab === 'payments' ? '#34d399' : 'var(--text-muted)',
              fontWeight:700,
              cursor:'pointer',
            }}
          >
            💳 Payments &amp; Confirmations ({supplierPayments.length})
          </button>
        </div>
      </div>

      {portalTab === 'payments' && (
        <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
          <div className="card" style={{ padding:'1.5rem' }}>
            <h2 style={{ fontSize:'1.2rem', fontWeight:800, marginBottom:'1rem', color:'var(--text-primary)' }}>
              💳 Recorded Payments &amp; Receipt Confirmation
            </h2>
            {supplierPayments.length === 0 ? (
              <div style={{ padding:'2.5rem', textAlign:'center', color:'var(--text-muted)' }}>
                No disbursements have been recorded for your account yet.
              </div>
            ) : (
              <div style={{ overflowX:'auto' }}>
                <table style={{ width:'100%', borderCollapse:'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom:'1px solid rgba(255,255,255,0.08)', textAlign:'left', fontSize:12, color:'var(--text-muted)' }}>
                      <th style={{ padding:'10px 12px' }}>Payment #</th>
                      <th style={{ padding:'10px 12px' }}>Payable / GRN</th>
                      <th style={{ padding:'10px 12px' }}>Date</th>
                      <th style={{ padding:'10px 12px' }}>Amount</th>
                      <th style={{ padding:'10px 12px' }}>Method &amp; Ref</th>
                      <th style={{ padding:'10px 12px' }}>Status</th>
                      <th style={{ padding:'10px 12px', textAlign:'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {supplierPayments.map((sp: any) => (
                      <tr key={sp.id} style={{ borderBottom:'1px solid rgba(255,255,255,0.05)', fontSize:13 }}>
                        <td style={{ padding:'12px', fontFamily:'monospace', fontWeight:700, color:'#818cf8' }}>{sp.paymentNo}</td>
                        <td style={{ padding:'12px' }}>
                          <div>{sp.payables?.payableNo || '—'}</div>
                          <div style={{ fontSize:11, color:'var(--text-muted)' }}>
                            GRN: {sp.payables?.receiving_records?.grnNo || '—'} · PO: {sp.payables?.purchase_orders?.orderNo || '—'}
                          </div>
                        </td>
                        <td style={{ padding:'12px' }}>{sp.paymentDate ? new Date(sp.paymentDate).toLocaleDateString() : '—'}</td>
                        <td style={{ padding:'12px', fontWeight:800, color:'#10b981' }}>ETB {Number(sp.amount || 0).toLocaleString()}</td>
                        <td style={{ padding:'12px', fontSize:12 }}>
                          <div>{sp.method}</div>
                          <div style={{ color:'var(--text-muted)' }}>{sp.reference || 'No reference'}</div>
                        </td>
                        <td style={{ padding:'12px' }}>
                          <span style={{
                            padding:'4px 8px',
                            borderRadius:6,
                            fontSize:11,
                            fontWeight:700,
                            background: sp.status === 'SUPPLIER_CONFIRMED' ? 'rgba(16,185,129,0.16)' : sp.status === 'DISPUTED' ? 'rgba(239,68,68,0.16)' : 'rgba(245,158,11,0.16)',
                            color: sp.status === 'SUPPLIER_CONFIRMED' ? '#34d399' : sp.status === 'DISPUTED' ? '#f87171' : '#fbbf24',
                          }}>
                            {sp.status}
                          </span>
                          {sp.disputeReason && <div style={{ fontSize:11, color:'#f87171', marginTop:4 }}>{sp.disputeReason}</div>}
                        </td>
                        <td style={{ padding:'12px', textAlign:'right' }}>
                          {sp.status !== 'SUPPLIER_CONFIRMED' ? (
                            <div style={{ display:'inline-flex', gap:8 }}>
                              <button
                                onClick={() => { setPaymentModal({ mode: 'confirm', payment: sp }); setPaymentNote(''); }}
                                style={{ padding:'6px 12px', borderRadius:6, border:'1px solid #10b981', background:'rgba(16,185,129,0.15)', color:'#34d399', fontWeight:700, fontSize:12, cursor:'pointer' }}
                              >
                                ✅ Confirm Receipt
                              </button>
                              <button
                                onClick={() => { setPaymentModal({ mode: 'dispute', payment: sp }); setPaymentNote(''); }}
                                style={{ padding:'6px 12px', borderRadius:6, border:'1px solid #ef4444', background:'rgba(239,68,68,0.15)', color:'#f87171', fontWeight:700, fontSize:12, cursor:'pointer' }}
                              >
                                ⚠️ Report Discrepancy
                              </button>
                            </div>
                          ) : (
                            <span style={{ fontSize:12, color:'#34d399', fontWeight:700 }}>
                              Confirmed {sp.supplierConfirmedAt ? new Date(sp.supplierConfirmedAt).toLocaleDateString() : ''}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card" style={{ padding:'1.5rem' }}>
            <h2 style={{ fontSize:'1.1rem', fontWeight:800, marginBottom:'1rem', color:'var(--text-primary)' }}>
              📄 Payables &amp; Settlement Summary
            </h2>
            {payables.length === 0 ? (
              <div style={{ color:'var(--text-muted)', fontSize:13 }}>No payables on file.</div>
            ) : (
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(260px, 1fr))', gap:'1rem' }}>
                {payables.map((p: any) => (
                  <div key={p.id} style={{ padding:'1rem', borderRadius:10, background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.07)' }}>
                    <div style={{ display:'flex', justifyContent:'space-between', marginBottom:6 }}>
                      <strong style={{ fontFamily:'monospace', color:'#f59e0b' }}>{p.payableNo}</strong>
                      <span style={{ fontSize:11, fontWeight:700 }}>{p.status}</span>
                    </div>
                    <div style={{ fontSize:12, color:'var(--text-muted)' }}>GRN: {p.receiving_records?.grnNo || '—'} · PO: {p.purchase_orders?.orderNo || '—'}</div>
                    <div style={{ marginTop:8, fontSize:13 }}>
                      Total: <strong>ETB {Number(p.totalAmount || 0).toLocaleString()}</strong> · Paid: <strong style={{ color:'#10b981' }}>ETB {Number(p.paidAmount || 0).toLocaleString()}</strong> · Balance: <strong style={{ color:'#fbbf24' }}>ETB {Number(p.balance || 0).toLocaleString()}</strong>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {portalTab === 'requests' && (
        <>

      {/* Stats Cards */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(220px, 1fr))', gap:'1rem', marginBottom:'2rem' }}>
        <div className="card" style={{ padding:'1.5rem', background:'linear-gradient(135deg, rgba(249,115,22,0.1), rgba(251,146,60,0.05))' }}>
          <div style={{ fontSize:13, fontWeight:600, color:'#fb923c', textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:8 }}>
            ⏳ Pending Response
          </div>
          <div style={{ fontSize:36, fontWeight:800, color:'#f97316' }}>{stats.pending}</div>
        </div>

        <div className="card" style={{ padding:'1.5rem', background:'linear-gradient(135deg, rgba(16,185,129,0.1), rgba(52,211,153,0.05))' }}>
          <div style={{ fontSize:13, fontWeight:600, color:'#10b981', textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:8 }}>
            ✅ Accepted
          </div>
          <div style={{ fontSize:36, fontWeight:800, color:'#10b981' }}>{stats.accepted}</div>
        </div>

        <div className="card" style={{ padding:'1.5rem', background:'linear-gradient(135deg, rgba(139,92,246,0.1), rgba(167,139,250,0.05))' }}>
          <div style={{ fontSize:13, fontWeight:600, color:'#8b5cf6', textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:8 }}>
            💬 Counterproposed
          </div>
          <div style={{ fontSize:36, fontWeight:800, color:'#8b5cf6' }}>{stats.counterproposed}</div>
        </div>

        <div className="card" style={{ padding:'1.5rem', background:'linear-gradient(135deg, rgba(239,68,68,0.1), rgba(248,113,113,0.05))' }}>
          <div style={{ fontSize:13, fontWeight:600, color:'#ef4444', textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:8 }}>
            ❌ Rejected
          </div>
          <div style={{ fontSize:36, fontWeight:800, color:'#ef4444' }}>{stats.rejected}</div>
        </div>
      </div>

      {/* Requests List */}
      <div className="card" style={{ padding:'1.5rem' }}>
        <h2 style={{ fontSize:'1.25rem', fontWeight:800, marginBottom:'1.5rem', color:'var(--text-primary)' }}>
          All Requests
        </h2>

        {requests.length === 0 && (
          <div style={{ textAlign:'center', padding:'3rem', color:'var(--text-muted)' }}>
            <div style={{ fontSize:48, marginBottom:12 }}>📭</div>
            <div style={{ fontSize:16, fontWeight:600, marginBottom:4 }}>No purchasing requests yet</div>
            <div style={{ fontSize:14 }}>New requests from the manager will appear here</div>
          </div>
        )}

        <div style={{ display:'grid', gap:'1rem' }}>
          {requests.map((req: any) => (
            <div
              key={req.id}
              className="card"
              style={{
                padding:'1.5rem',
                background:'rgba(255,255,255,0.02)',
                border:'1px solid rgba(255,255,255,0.08)',
                cursor:'pointer',
                transition:'all 0.2s',
              }}
              onClick={() => setSelectedRequest(req)}
            >
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'start', marginBottom:12 }}>
                <div>
                  <div style={{ fontSize:16, fontWeight:700, color:'#a5b4fc', marginBottom:6 }}>
                    {req.requestNo}
                  </div>
                  <div style={{ fontSize:14, color:'var(--text-muted)', marginBottom:8 }}>
                    {req.coffee_origins?.name} • {req.quantityKg.toLocaleString()} kg @ ETB {req.estimatedPricePerKg}/kg
                  </div>
                </div>
                <div style={{
                  padding:'6px 14px',
                  borderRadius:20,
                  fontSize:12,
                  fontWeight:700,
                  background:
                    req.supplierStatus === 'PENDING' ? 'rgba(249,115,22,0.15)' :
                    req.supplierStatus === 'ACCEPTED' ? 'rgba(16,185,129,0.15)' :
                    req.supplierStatus === 'COUNTERPROPOSED' ? 'rgba(139,92,246,0.15)' :
                    'rgba(239,68,68,0.15)',
                  color:
                    req.supplierStatus === 'PENDING' ? '#fb923c' :
                    req.supplierStatus === 'ACCEPTED' ? '#10b981' :
                    req.supplierStatus === 'COUNTERPROPOSED' ? '#8b5cf6' :
                    '#ef4444',
                }}>
                  {req.supplierStatus}
                </div>
              </div>

              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(150px, 1fr))', gap:12, fontSize:13 }}>
                <div>
                  <div style={{ color:'var(--text-muted)', fontSize:11, marginBottom:2 }}>Total Value</div>
                  <div style={{ fontWeight:600, color:'var(--text-primary)' }}>
                    ETB {req.totalEstimated.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div style={{ color:'var(--text-muted)', fontSize:11, marginBottom:2 }}>Created</div>
                  <div style={{ fontWeight:600, color:'var(--text-primary)' }}>
                    {new Date(req.createdAt).toLocaleDateString()}
                  </div>
                </div>
                {req.responseDeadline && (
                  <div>
                    <div style={{ color:'var(--text-muted)', fontSize:11, marginBottom:2 }}>Deadline</div>
                    <div style={{ fontWeight:600, color:'var(--text-primary)' }}>
                      {new Date(req.responseDeadline).toLocaleDateString()}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Request Details Modal */}
      {selectedRequest && !modal && (
        <div className="modal-overlay" onClick={() => setSelectedRequest(null)}>
          <div className="card" style={{ width:'100%', maxWidth:700, padding:'2rem', maxHeight:'90vh', overflowY:'auto' }} onClick={e => e.stopPropagation()}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'start', marginBottom:'1.5rem' }}>
              <div>
                <h2 style={{ fontSize:'1.5rem', fontWeight:800, margin:0, marginBottom:8 }}>
                  {selectedRequest.requestNo}
                </h2>
                <div style={{
                  display:'inline-block',
                  padding:'6px 14px',
                  borderRadius:20,
                  fontSize:12,
                  fontWeight:700,
                  background:
                    selectedRequest.supplierStatus === 'PENDING' ? 'rgba(249,115,22,0.15)' :
                    selectedRequest.supplierStatus === 'ACCEPTED' ? 'rgba(16,185,129,0.15)' :
                    selectedRequest.supplierStatus === 'COUNTERPROPOSED' ? 'rgba(139,92,246,0.15)' :
                    'rgba(239,68,68,0.15)',
                  color:
                    selectedRequest.supplierStatus === 'PENDING' ? '#fb923c' :
                    selectedRequest.supplierStatus === 'ACCEPTED' ? '#10b981' :
                    selectedRequest.supplierStatus === 'COUNTERPROPOSED' ? '#8b5cf6' :
                    '#ef4444',
                }}>
                  {selectedRequest.supplierStatus}
                </div>
              </div>
              <button
                onClick={() => setSelectedRequest(null)}
                style={{ background:'none', border:'none', fontSize:24, cursor:'pointer', color:'var(--text-muted)' }}
              >
                ✕
              </button>
            </div>

            {/* Request Details */}
            <div style={{ display:'grid', gap:'1rem', marginBottom:'2rem' }}>
              <div>
                <div style={{ fontSize:12, fontWeight:700, color:'var(--text-muted)', marginBottom:4, textTransform:'uppercase', letterSpacing:'0.05em' }}>
                  Coffee Origin
                </div>
                <div style={{ fontSize:16, fontWeight:600, color:'var(--text-primary)' }}>
                  {selectedRequest.coffee_origins?.name}
                </div>
              </div>

              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'1rem' }}>
                <div>
                  <div style={{ fontSize:12, fontWeight:700, color:'var(--text-muted)', marginBottom:4, textTransform:'uppercase', letterSpacing:'0.05em' }}>
                    Quantity
                  </div>
                  <div style={{ fontSize:16, fontWeight:600, color:'var(--text-primary)' }}>
                    {selectedRequest.quantityKg.toLocaleString()} kg
                  </div>
                </div>
                <div>
                  <div style={{ fontSize:12, fontWeight:700, color:'var(--text-muted)', marginBottom:4, textTransform:'uppercase', letterSpacing:'0.05em' }}>
                    Price per kg
                  </div>
                  <div style={{ fontSize:16, fontWeight:600, color:'var(--text-primary)' }}>
                    ETB {selectedRequest.estimatedPricePerKg.toLocaleString()}
                  </div>
                </div>
              </div>

              <div>
                <div style={{ fontSize:12, fontWeight:700, color:'var(--text-muted)', marginBottom:4, textTransform:'uppercase', letterSpacing:'0.05em' }}>
                  Total Value
                </div>
                <div style={{ fontSize:20, fontWeight:700, color:'#10b981' }}>
                  ETB {selectedRequest.totalEstimated.toLocaleString()}
                </div>
              </div>

              {selectedRequest.qualityRequirements && (
                <div>
                  <div style={{ fontSize:12, fontWeight:700, color:'var(--text-muted)', marginBottom:4, textTransform:'uppercase', letterSpacing:'0.05em' }}>
                    Quality Requirements
                  </div>
                  <div style={{ fontSize:14, color:'var(--text-primary)', padding:'0.75rem', background:'rgba(255,255,255,0.03)', borderRadius:8 }}>
                    {selectedRequest.qualityRequirements}
                  </div>
                </div>
              )}

              {selectedRequest.notes && (
                <div>
                  <div style={{ fontSize:12, fontWeight:700, color:'var(--text-muted)', marginBottom:4, textTransform:'uppercase', letterSpacing:'0.05em' }}>
                    Manager Notes
                  </div>
                  <div style={{ fontSize:14, color:'var(--text-primary)', padding:'0.75rem', background:'rgba(255,255,255,0.03)', borderRadius:8 }}>
                    {selectedRequest.notes}
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            {selectedRequest.supplierStatus === 'PENDING' && (
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'0.75rem' }}>
                <button
                  onClick={() => { setModal('accept'); setFormData({}); }}
                  style={{
                    padding:'0.875rem',
                    background:'linear-gradient(135deg, #10b981, #059669)',
                    border:'none',
                    borderRadius:10,
                    color:'#fff',
                    fontWeight:700,
                    fontSize:14,
                    cursor:'pointer',
                  }}
                >
                  ✅ Accept
                </button>
                <button
                  onClick={() => { setModal('counter'); setFormData({
                    proposedQuantityKg: selectedRequest.quantityKg,
                    proposedPricePerKg: selectedRequest.estimatedPricePerKg,
                  }); }}
                  style={{
                    padding:'0.875rem',
                    background:'linear-gradient(135deg, #8b5cf6, #7c3aed)',
                    border:'none',
                    borderRadius:10,
                    color:'#fff',
                    fontWeight:700,
                    fontSize:14,
                    cursor:'pointer',
                  }}
                >
                  💬 Counter
                </button>
                <button
                  onClick={() => { setModal('reject'); setFormData({}); }}
                  style={{
                    padding:'0.875rem',
                    background:'linear-gradient(135deg, #ef4444, #dc2626)',
                    border:'none',
                    borderRadius:10,
                    color:'#fff',
                    fontWeight:700,
                    fontSize:14,
                    cursor:'pointer',
                  }}
                >
                  ❌ Reject
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Accept Modal */}
      {modal === 'accept' && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="card" style={{ width:'100%', maxWidth:500, padding:'2rem' }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontSize:'1.25rem', fontWeight:800, marginBottom:'1rem' }}>✅ Accept Request</h2>
            <p style={{ color:'var(--text-muted)', marginBottom:'1.5rem' }}>
              You are accepting the request with the original terms.
            </p>
            <div style={{ marginBottom:'1.5rem' }}>
              <label style={{ display:'block', fontSize:13, fontWeight:600, marginBottom:6 }}>Notes (Optional)</label>
              <textarea
                value={formData.notes || ''}
                onChange={e => setFormData({...formData, notes: e.target.value})}
                placeholder="Any additional comments..."
                style={{
                  width:'100%',
                  padding:'0.75rem',
                  background:'rgba(255,255,255,0.05)',
                  border:'1px solid rgba(255,255,255,0.1)',
                  borderRadius:8,
                  color:'var(--text-primary)',
                  fontSize:14,
                  resize:'vertical',
                  minHeight:80,
                }}
              />
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0.75rem' }}>
              <button
                onClick={() => setModal(null)}
                disabled={responding}
                style={{
                  padding:'0.875rem',
                  background:'rgba(255,255,255,0.05)',
                  border:'1px solid rgba(255,255,255,0.1)',
                  borderRadius:8,
                  color:'var(--text-primary)',
                  fontWeight:600,
                  cursor:'pointer',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleAccept}
                disabled={responding}
                style={{
                  padding:'0.875rem',
                  background:'linear-gradient(135deg, #10b981, #059669)',
                  border:'none',
                  borderRadius:8,
                  color:'#fff',
                  fontWeight:700,
                  cursor:'pointer',
                }}
              >
                {responding ? 'Accepting...' : 'Confirm Accept'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {modal === 'reject' && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="card" style={{ width:'100%', maxWidth:500, padding:'2rem' }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontSize:'1.25rem', fontWeight:800, marginBottom:'1rem' }}>❌ Reject Request</h2>
            <p style={{ color:'var(--text-muted)', marginBottom:'1.5rem' }}>
              Please provide a reason for rejection.
            </p>
            <div style={{ marginBottom:'1.5rem' }}>
              <label style={{ display:'block', fontSize:13, fontWeight:600, marginBottom:6 }}>Rejection Reason *</label>
              <textarea
                value={formData.reason || ''}
                onChange={e => setFormData({...formData, reason: e.target.value})}
                placeholder="Explain why you cannot fulfill this request..."
                required
                style={{
                  width:'100%',
                  padding:'0.75rem',
                  background:'rgba(255,255,255,0.05)',
                  border:'1px solid rgba(255,255,255,0.1)',
                  borderRadius:8,
                  color:'var(--text-primary)',
                  fontSize:14,
                  resize:'vertical',
                  minHeight:100,
                }}
              />
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0.75rem' }}>
              <button
                onClick={() => setModal(null)}
                disabled={responding}
                style={{
                  padding:'0.875rem',
                  background:'rgba(255,255,255,0.05)',
                  border:'1px solid rgba(255,255,255,0.1)',
                  borderRadius:8,
                  color:'var(--text-primary)',
                  fontWeight:600,
                  cursor:'pointer',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                disabled={responding}
                style={{
                  padding:'0.875rem',
                  background:'linear-gradient(135deg, #ef4444, #dc2626)',
                  border:'none',
                  borderRadius:8,
                  color:'#fff',
                  fontWeight:700,
                  cursor:'pointer',
                }}
              >
                {responding ? 'Rejecting...' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Counterproposal Modal */}
      {modal === 'counter' && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="card" style={{ width:'100%', maxWidth:500, padding:'2rem' }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontSize:'1.25rem', fontWeight:800, marginBottom:'1rem' }}>💬 Submit Counterproposal</h2>
            <p style={{ color:'var(--text-muted)', marginBottom:'1.5rem' }}>
              Propose alternative terms for this request.
            </p>

            <div style={{ display:'grid', gap:'1rem', marginBottom:'1.5rem' }}>
              <div>
                <label style={{ display:'block', fontSize:13, fontWeight:600, marginBottom:6 }}>Proposed Quantity (kg)</label>
                <input
                  type="number"
                  value={formData.proposedQuantityKg || ''}
                  onChange={e => setFormData({...formData, proposedQuantityKg: e.target.value})}
                  style={{
                    width:'100%',
                    padding:'0.75rem',
                    background:'rgba(255,255,255,0.05)',
                    border:'1px solid rgba(255,255,255,0.1)',
                    borderRadius:8,
                    color:'var(--text-primary)',
                    fontSize:14,
                  }}
                />
              </div>

              <div>
                <label style={{ display:'block', fontSize:13, fontWeight:600, marginBottom:6 }}>Proposed Price per kg (ETB)</label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.proposedPricePerKg || ''}
                  onChange={e => setFormData({...formData, proposedPricePerKg: e.target.value})}
                  style={{
                    width:'100%',
                    padding:'0.75rem',
                    background:'rgba(255,255,255,0.05)',
                    border:'1px solid rgba(255,255,255,0.1)',
                    borderRadius:8,
                    color:'var(--text-primary)',
                    fontSize:14,
                  }}
                />
              </div>

              <div>
                <label style={{ display:'block', fontSize:13, fontWeight:600, marginBottom:6 }}>Proposed Delivery Date</label>
                <input
                  type="date"
                  value={formData.proposedDeliveryDate || ''}
                  onChange={e => setFormData({...formData, proposedDeliveryDate: e.target.value})}
                  style={{
                    width:'100%',
                    padding:'0.75rem',
                    background:'rgba(255,255,255,0.05)',
                    border:'1px solid rgba(255,255,255,0.1)',
                    borderRadius:8,
                    color:'var(--text-primary)',
                    fontSize:14,
                  }}
                />
              </div>

              <div>
                <label style={{ display:'block', fontSize:13, fontWeight:600, marginBottom:6 }}>Notes</label>
                <textarea
                  value={formData.notes || ''}
                  onChange={e => setFormData({...formData, notes: e.target.value})}
                  placeholder="Explain your counterproposal..."
                  style={{
                    width:'100%',
                    padding:'0.75rem',
                    background:'rgba(255,255,255,0.05)',
                    border:'1px solid rgba(255,255,255,0.1)',
                    borderRadius:8,
                    color:'var(--text-primary)',
                    fontSize:14,
                    resize:'vertical',
                    minHeight:80,
                  }}
                />
              </div>
            </div>

            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0.75rem' }}>
              <button
                onClick={() => setModal(null)}
                disabled={responding}
                style={{
                  padding:'0.875rem',
                  background:'rgba(255,255,255,0.05)',
                  border:'1px solid rgba(255,255,255,0.1)',
                  borderRadius:8,
                  color:'var(--text-primary)',
                  fontWeight:600,
                  cursor:'pointer',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleCounterpropose}
                disabled={responding}
                style={{
                  padding:'0.875rem',
                  background:'linear-gradient(135deg, #8b5cf6, #7c3aed)',
                  border:'none',
                  borderRadius:8,
                  color:'#fff',
                  fontWeight:700,
                  cursor:'pointer',
                }}
              >
                {responding ? 'Submitting...' : 'Submit Proposal'}
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}

      {paymentModal && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.65)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:999, padding:16 }}>
          <div className="card" style={{ width:'100%', maxWidth:480, padding:'1.5rem' }}>
            <h3 style={{ margin:'0 0 8px', fontSize:'1.15rem', fontWeight:800 }}>
              {paymentModal.mode === 'confirm' ? '✅ Confirm Payment Receipt' : '⚠️ Report Payment Discrepancy'}
            </h3>
            <p style={{ fontSize:13, color:'var(--text-muted)', marginBottom:16 }}>
              Payment <strong>{paymentModal.payment.paymentNo}</strong> — <strong>ETB {Number(paymentModal.payment.amount || 0).toLocaleString()}</strong> ({paymentModal.payment.method})
            </p>
            <label style={{ display:'block', fontSize:12, fontWeight:700, marginBottom:6 }}>
              {paymentModal.mode === 'confirm' ? 'Confirmation Note (optional)' : 'Discrepancy Reason (required) *'}
            </label>
            <textarea
              rows={3}
              value={paymentNote}
              onChange={(e) => setPaymentNote(e.target.value)}
              placeholder={paymentModal.mode === 'confirm' ? 'e.g. Received in our CBE account' : 'Describe the discrepancy (wrong amount, not received, etc.)'}
              style={{ width:'100%', padding:10, borderRadius:8, background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.12)', color:'var(--text-primary)', marginBottom:16 }}
            />
            <div style={{ display:'flex', justifyContent:'flex-end', gap:10 }}>
              <button
                onClick={() => setPaymentModal(null)}
                disabled={responding}
                style={{ padding:'8px 16px', borderRadius:8, border:'1px solid rgba(255,255,255,0.12)', background:'transparent', color:'var(--text-primary)', cursor:'pointer' }}
              >
                Cancel
              </button>
              <button
                onClick={paymentModal.mode === 'confirm' ? handleConfirmPayment : handleDisputePayment}
                disabled={responding}
                style={{
                  padding:'8px 16px',
                  borderRadius:8,
                  border:'none',
                  background: paymentModal.mode === 'confirm' ? '#10b981' : '#ef4444',
                  color:'#fff',
                  fontWeight:700,
                  cursor:'pointer',
                }}
              >
                {responding ? 'Saving...' : paymentModal.mode === 'confirm' ? 'Confirm Receipt' : 'Submit Discrepancy'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
