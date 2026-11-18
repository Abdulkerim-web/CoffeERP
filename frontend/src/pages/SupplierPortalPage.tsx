import { useEffect, useState } from 'react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';

export default function SupplierPortalPage() {
  const [requests, setRequests] = useState<any[]>([]);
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
      const r = await api.get('/purchasing-requests/supplier/my-requests');
      setRequests(r.data?.data || []);
    } catch (err: any) {
      console.error('Error loading requests:', err);
    } finally {
      setLoading(false);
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
      <div style={{ marginBottom:'2rem' }}>
        <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:8 }}>
          <div style={{ fontSize:32 }}>📋</div>
          <div>
            <h1 style={{ fontSize:'2rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>
              Purchasing Requests
            </h1>
            <p style={{ color:'var(--text-muted)', fontSize:15, margin:'4px 0 0' }}>
              Welcome, {user?.name} — Manage your purchasing requests and responses
            </p>
          </div>
        </div>
      </div>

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
    </div>
  );
}
