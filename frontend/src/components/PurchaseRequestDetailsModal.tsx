import { useState } from 'react';
import api from '../lib/api';
import { Badge } from './Modal';

interface PurchaseRequestDetailsModalProps {
  open: boolean;
  onClose: () => void;
  request: any;
}

export default function PurchaseRequestDetailsModal({ open, onClose, request }: PurchaseRequestDetailsModalProps) {
  const [loading, setLoading] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [showApproveDialog, setShowApproveDialog] = useState(false);
  const [showPODialog, setShowPODialog] = useState(false);
  const [generatedPO, setGeneratedPO] = useState<any>(null);

  if (!open) return null;

  const canApprove = request.status === 'PENDING' && request.supplierStatus === 'ACCEPTED';
  const canReject = request.status === 'PENDING';
  const canGeneratePO = request.status === 'APPROVED' && !request.purchase_orders;

  async function handleApprove() {
    if (!confirm('Are you sure you want to approve this purchase request? This will allow generating the official Purchase Order.')) {
      setShowApproveDialog(false);
      return;
    }
    
    setLoading(true);
    try {
      await api.put(`/purchasing-requests/manager/${request.id}/approve`);
      alert('✅ Purchase request approved successfully!');
      setShowApproveDialog(false);
      onClose();
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to approve request');
    } finally {
      setLoading(false);
    }
  }

  async function handleReject() {
    if (!rejectionReason.trim()) {
      alert('Please provide a rejection reason');
      return;
    }

    if (!confirm('Are you sure you want to reject this purchase request? This action cannot be undone.')) {
      return;
    }

    setLoading(true);
    try {
      await api.put(`/purchasing-requests/manager/${request.id}/reject`, { reason: rejectionReason });
      alert('Purchase request rejected');
      setShowRejectDialog(false);
      onClose();
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to reject request');
    } finally {
      setLoading(false);
    }
  }

  async function handleGeneratePO() {
    if (!confirm('Generate official Purchase Order? This will create a binding purchase order document.')) {
      setShowPODialog(false);
      return;
    }

    setLoading(true);
    try {
      const res = await api.post(`/purchasing-requests/manager/${request.id}/create-purchase-order`);
      const po = res.data?.data;
      setGeneratedPO(po);
      alert(`✅ Purchase Order ${po?.orderNo} generated successfully!`);
      setShowPODialog(false);
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to generate Purchase Order');
    } finally {
      setLoading(false);
    }
  }

  const formatDate = (d: any) => d ? new Date(d).toLocaleDateString('en-GB') : '—';
  const formatDateTime = (d: any) => d ? new Date(d).toLocaleString('en-GB') : '—';

  return (
    <div 
      style={{ 
        position:'fixed', 
        inset:0, 
        background:'rgba(0,0,0,0.75)', 
        backdropFilter:'blur(8px)', 
        display:'flex', 
        alignItems:'center', 
        justifyContent:'center', 
        zIndex:1000,
        padding:'1rem',
        overflowY:'auto'
      }}
      onClick={onClose}
    >
      <div 
        className="card" 
        style={{ 
          width:'100%', 
          maxWidth:900, 
          maxHeight:'95vh', 
          overflowY:'auto', 
          padding:0,
          margin:'auto'
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ 
          padding:'1.5rem', 
          borderBottom:'1px solid var(--border-subtle)', 
          background:'linear-gradient(135deg, rgba(99,102,241,0.1), rgba(139,92,246,0.1))',
          display:'flex',
          justifyContent:'space-between',
          alignItems:'flex-start'
        }}>
          <div>
            <h2 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>
              📋 {request.requestNo}
            </h2>
            <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>
              Purchase Request Details
            </p>
          </div>
          <button 
            onClick={onClose}
            style={{ 
              background:'none', 
              border:'none', 
              fontSize:'1.5rem', 
              cursor:'pointer', 
              color:'var(--text-muted)',
              padding:'0 8px'
            }}
          >
            ×
          </button>
        </div>

        <div style={{ padding:'1.5rem', display:'flex', flexDirection:'column', gap:'1.5rem' }}>
          {/* Status Badges */}
          <div style={{ display:'flex', gap:12, flexWrap:'wrap' }}>
            <div style={{ display:'flex', alignItems:'center', gap:8 }}>
              <span style={{ fontSize:'0.75rem', color:'var(--text-muted)', fontWeight:600 }}>Manager Status:</span>
              <Badge status={request.status} />
            </div>
            <div style={{ display:'flex', alignItems:'center', gap:8 }}>
              <span style={{ fontSize:'0.75rem', color:'var(--text-muted)', fontWeight:600 }}>Supplier Status:</span>
              <Badge status={request.supplierStatus || 'PENDING'} />
            </div>
          </div>

          {/* Supplier & Origin Info */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(250px, 1fr))', gap:'1rem' }}>
            <div className="card" style={{ padding:'1rem', background:'rgba(99,102,241,0.05)' }}>
              <div style={{ fontSize:'0.7rem', color:'var(--text-muted)', fontWeight:700, textTransform:'uppercase', marginBottom:8 }}>Supplier</div>
              <div style={{ fontSize:'1.1rem', fontWeight:700, color:'var(--text-primary)' }}>{request.suppliers?.name || '—'}</div>
              <div style={{ fontSize:'0.8rem', color:'var(--text-muted)', marginTop:4 }}>{request.suppliers?.email || '—'}</div>
            </div>
            <div className="card" style={{ padding:'1rem', background:'rgba(16,185,129,0.05)' }}>
              <div style={{ fontSize:'0.7rem', color:'var(--text-muted)', fontWeight:700, textTransform:'uppercase', marginBottom:8 }}>Coffee Origin</div>
              <div style={{ fontSize:'1.1rem', fontWeight:700, color:'var(--text-primary)' }}>{request.coffee_origins?.name || '—'}</div>
              <div style={{ fontSize:'0.8rem', color:'var(--text-muted)', marginTop:4 }}>{request.coffee_origins?.region || '—'}</div>
            </div>
          </div>

          {/* Order Details */}
          <div className="card" style={{ padding:'1.5rem', background:'rgba(255,255,255,0.02)' }}>
            <h3 style={{ fontSize:'1rem', fontWeight:700, color:'var(--text-primary)', margin:'0 0 1rem' }}>Order Details</h3>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(200px, 1fr))', gap:'1rem' }}>
              <div>
                <div style={{ fontSize:'0.7rem', color:'var(--text-muted)', fontWeight:600, marginBottom:4 }}>Quantity</div>
                <div style={{ fontSize:'1.5rem', fontWeight:800, color:'#10b981' }}>{request.quantityKg?.toLocaleString()} kg</div>
              </div>
              <div>
                <div style={{ fontSize:'0.7rem', color:'var(--text-muted)', fontWeight:600, marginBottom:4 }}>Price per kg</div>
                <div style={{ fontSize:'1.5rem', fontWeight:800, color:'#6366f1' }}>ETB {request.estimatedPricePerKg?.toLocaleString()}</div>
              </div>
              <div>
                <div style={{ fontSize:'0.7rem', color:'var(--text-muted)', fontWeight:600, marginBottom:4 }}>Total Value</div>
                <div style={{ fontSize:'1.5rem', fontWeight:800, color:'#f59e0b' }}>
                  {request.currency} {request.totalEstimated?.toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          {/* Delivery & Payment Terms */}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'1rem' }}>
            <div>
              <div style={{ fontSize:'0.75rem', color:'var(--text-muted)', fontWeight:700, marginBottom:8 }}>Expected Delivery</div>
              <div style={{ fontSize:'0.95rem', color:'var(--text-primary)' }}>{formatDate(request.expectedDeliveryDate)}</div>
              <div style={{ fontSize:'0.75rem', color:'var(--text-muted)', marginTop:4 }}>{request.deliveryLocation || '—'}</div>
            </div>
            <div>
              <div style={{ fontSize:'0.75rem', color:'var(--text-muted)', fontWeight:700, marginBottom:8 }}>Payment Terms</div>
              <div style={{ fontSize:'0.95rem', color:'var(--text-primary)' }}>{request.paymentTerms || '—'}</div>
            </div>
          </div>

          {/* Quality Requirements */}
          {request.qualityRequirements && (
            <div>
              <div style={{ fontSize:'0.75rem', color:'var(--text-muted)', fontWeight:700, marginBottom:8 }}>Quality Requirements</div>
              <div style={{ fontSize:'0.9rem', color:'var(--text-primary)', padding:'0.75rem', background:'rgba(255,255,255,0.03)', borderRadius:8 }}>
                {request.qualityRequirements}
              </div>
            </div>
          )}

          {/* Notes */}
          {request.notes && (
            <div>
              <div style={{ fontSize:'0.75rem', color:'var(--text-muted)', fontWeight:700, marginBottom:8 }}>Manager Notes</div>
              <div style={{ fontSize:'0.9rem', color:'var(--text-primary)', padding:'0.75rem', background:'rgba(255,255,255,0.03)', borderRadius:8 }}>
                {request.notes}
              </div>
            </div>
          )}

          {/* Supplier Response */}
          {request.supplierResponseNotes && (
            <div className="card" style={{ padding:'1rem', background:'rgba(16,185,129,0.05)', border:'1px solid rgba(16,185,129,0.2)' }}>
              <div style={{ fontSize:'0.75rem', color:'#10b981', fontWeight:700, marginBottom:8 }}>Supplier Response</div>
              <div style={{ fontSize:'0.9rem', color:'var(--text-primary)' }}>{request.supplierResponseNotes}</div>
              <div style={{ fontSize:'0.75rem', color:'var(--text-muted)', marginTop:8 }}>
                Responded: {formatDateTime(request.supplierResponseAt)}
              </div>
            </div>
          )}

          {/* Counterproposal Details */}
          {request.supplierStatus === 'COUNTERPROPOSED' && (
            <div className="card" style={{ padding:'1rem', background:'rgba(245,158,11,0.05)', border:'1px solid rgba(245,158,11,0.2)' }}>
              <div style={{ fontSize:'0.85rem', color:'#f59e0b', fontWeight:700, marginBottom:12 }}>⚠️ Supplier Counterproposal</div>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(150px, 1fr))', gap:'1rem' }}>
                {request.supplierProposedQuantityKg && (
                  <div>
                    <div style={{ fontSize:'0.7rem', color:'var(--text-muted)', marginBottom:4 }}>Proposed Quantity</div>
                    <div style={{ fontSize:'1.2rem', fontWeight:700, color:'#f59e0b' }}>{request.supplierProposedQuantityKg.toLocaleString()} kg</div>
                  </div>
                )}
                {request.supplierProposedPricePerKg && (
                  <div>
                    <div style={{ fontSize:'0.7rem', color:'var(--text-muted)', marginBottom:4 }}>Proposed Price/kg</div>
                    <div style={{ fontSize:'1.2rem', fontWeight:700, color:'#f59e0b' }}>ETB {request.supplierProposedPricePerKg.toLocaleString()}</div>
                  </div>
                )}
                {request.supplierProposedDeliveryDate && (
                  <div>
                    <div style={{ fontSize:'0.7rem', color:'var(--text-muted)', marginBottom:4 }}>Proposed Delivery</div>
                    <div style={{ fontSize:'1.2rem', fontWeight:700, color:'#f59e0b' }}>{formatDate(request.supplierProposedDeliveryDate)}</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Timeline */}
          <div>
            <div style={{ fontSize:'0.85rem', color:'var(--text-muted)', fontWeight:700, marginBottom:12 }}>Timeline</div>
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              <div style={{ display:'flex', alignItems:'center', gap:12, padding:'0.5rem', background:'rgba(255,255,255,0.02)', borderRadius:6 }}>
                <div style={{ fontSize:'1.2rem' }}>📝</div>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:'0.8rem', color:'var(--text-primary)', fontWeight:600 }}>Request Created</div>
                  <div style={{ fontSize:'0.7rem', color:'var(--text-muted)' }}>{formatDateTime(request.createdAt)}</div>
                </div>
              </div>
              
              {request.supplierResponseAt && (
                <div style={{ display:'flex', alignItems:'center', gap:12, padding:'0.5rem', background:'rgba(255,255,255,0.02)', borderRadius:6 }}>
                  <div style={{ fontSize:'1.2rem' }}>
                    {request.supplierStatus === 'ACCEPTED' ? '✅' : request.supplierStatus === 'REJECTED' ? '❌' : '💬'}
                  </div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:'0.8rem', color:'var(--text-primary)', fontWeight:600 }}>Supplier {request.supplierStatus}</div>
                    <div style={{ fontSize:'0.7rem', color:'var(--text-muted)' }}>{formatDateTime(request.supplierResponseAt)}</div>
                  </div>
                </div>
              )}

              {request.approvedAt && (
                <div style={{ display:'flex', alignItems:'center', gap:12, padding:'0.5rem', background:'rgba(255,255,255,0.02)', borderRadius:6 }}>
                  <div style={{ fontSize:'1.2rem' }}>{request.status === 'APPROVED' ? '✅' : '❌'}</div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:'0.8rem', color:'var(--text-primary)', fontWeight:600 }}>Manager {request.status}</div>
                    <div style={{ fontSize:'0.7rem', color:'var(--text-muted)' }}>{formatDateTime(request.approvedAt)}</div>
                  </div>
                </div>
              )}

              {request.purchase_orders && (
                <div style={{ display:'flex', alignItems:'center', gap:12, padding:'0.5rem', background:'rgba(16,185,129,0.1)', borderRadius:6, border:'1px solid rgba(16,185,129,0.3)' }}>
                  <div style={{ fontSize:'1.2rem' }}>📄</div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:'0.8rem', color:'#10b981', fontWeight:700 }}>Purchase Order: {request.purchase_orders.orderNo}</div>
                    <div style={{ fontSize:'0.7rem', color:'var(--text-muted)' }}>{formatDateTime(request.purchase_orders.createdAt)}</div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Generated PO Display */}
          {generatedPO && (
            <div className="card" style={{ padding:'1.5rem', background:'linear-gradient(135deg, rgba(16,185,129,0.1), rgba(6,182,212,0.1))', border:'2px solid #10b981' }}>
              <div style={{ textAlign:'center', marginBottom:'1rem' }}>
                <div style={{ fontSize:'2rem' }}>🎉</div>
                <h3 style={{ fontSize:'1.2rem', fontWeight:800, color:'#10b981', margin:'8px 0' }}>
                  Purchase Order Generated!
                </h3>
                <div style={{ fontSize:'1.5rem', fontWeight:700, color:'var(--text-primary)' }}>
                  {generatedPO.orderNo}
                </div>
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:'1rem', marginTop:'1rem' }}>
                <div style={{ textAlign:'center' }}>
                  <div style={{ fontSize:'0.7rem', color:'var(--text-muted)' }}>Quantity</div>
                  <div style={{ fontSize:'1.1rem', fontWeight:700, color:'var(--text-primary)' }}>{generatedPO.quantityKg?.toLocaleString()} kg</div>
                </div>
                <div style={{ textAlign:'center' }}>
                  <div style={{ fontSize:'0.7rem', color:'var(--text-muted)' }}>Price/kg</div>
                  <div style={{ fontSize:'1.1rem', fontWeight:700, color:'var(--text-primary)' }}>ETB {generatedPO.agreedPricePerKg?.toLocaleString()}</div>
                </div>
                <div style={{ textAlign:'center' }}>
                  <div style={{ fontSize:'0.7rem', color:'var(--text-muted)' }}>Total</div>
                  <div style={{ fontSize:'1.1rem', fontWeight:700, color:'#10b981' }}>ETB {generatedPO.totalAmount?.toLocaleString()}</div>
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display:'flex', gap:12, marginTop:'1rem', flexWrap:'wrap' }}>
            {canApprove && !showApproveDialog && (
              <button 
                onClick={() => setShowApproveDialog(true)}
                disabled={loading}
                style={{ 
                  flex:1,
                  minWidth:150,
                  padding:'12px 24px', 
                  background:'linear-gradient(135deg, #10b981, #059669)', 
                  border:'none', 
                  borderRadius:8, 
                  color:'#fff', 
                  fontSize:14, 
                  fontWeight:700, 
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.6 : 1
                }}
              >
                ✅ Approve Request
              </button>
            )}

            {showApproveDialog && (
              <div style={{ flex:1, padding:'1rem', background:'rgba(16,185,129,0.1)', borderRadius:8, border:'1px solid #10b981' }}>
                <p style={{ fontSize:'0.9rem', color:'var(--text-primary)', margin:'0 0 12px' }}>
                  Approve this purchase request? This will allow generating the official Purchase Order.
                </p>
                <div style={{ display:'flex', gap:8 }}>
                  <button 
                    onClick={handleApprove}
                    disabled={loading}
                    style={{ 
                      flex:1,
                      padding:'8px 16px', 
                      background:'#10b981', 
                      border:'none', 
                      borderRadius:6, 
                      color:'#fff', 
                      fontSize:13, 
                      fontWeight:700, 
                      cursor: loading ? 'not-allowed' : 'pointer'
                    }}
                  >
                    {loading ? 'Approving...' : 'Confirm Approval'}
                  </button>
                  <button 
                    onClick={() => setShowApproveDialog(false)}
                    disabled={loading}
                    style={{ 
                      padding:'8px 16px', 
                      background:'rgba(255,255,255,0.1)', 
                      border:'1px solid var(--border-subtle)', 
                      borderRadius:6, 
                      color:'var(--text-primary)', 
                      fontSize:13, 
                      fontWeight:600, 
                      cursor:'pointer'
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {canReject && !showRejectDialog && (
              <button 
                onClick={() => setShowRejectDialog(true)}
                disabled={loading}
                style={{ 
                  flex:1,
                  minWidth:150,
                  padding:'12px 24px', 
                  background:'rgba(239,68,68,0.1)', 
                  border:'1px solid #ef4444', 
                  borderRadius:8, 
                  color:'#ef4444', 
                  fontSize:14, 
                  fontWeight:700, 
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.6 : 1
                }}
              >
                ❌ Reject Request
              </button>
            )}

            {showRejectDialog && (
              <div style={{ flex:1, padding:'1rem', background:'rgba(239,68,68,0.1)', borderRadius:8, border:'1px solid #ef4444' }}>
                <p style={{ fontSize:'0.9rem', color:'var(--text-primary)', margin:'0 0 8px' }}>
                  Reason for rejection (required):
                </p>
                <textarea
                  value={rejectionReason}
                  onChange={e => setRejectionReason(e.target.value)}
                  placeholder="Explain why this request is being rejected..."
                  style={{ 
                    width:'100%', 
                    minHeight:80, 
                    padding:'8px 12px', 
                    fontSize:'0.85rem',
                    borderRadius:6,
                    border:'1px solid var(--border-subtle)',
                    background:'var(--bg-elevated)',
                    color:'var(--text-primary)',
                    fontFamily:'inherit',
                    marginBottom:8
                  }}
                />
                <div style={{ display:'flex', gap:8 }}>
                  <button 
                    onClick={handleReject}
                    disabled={loading || !rejectionReason.trim()}
                    style={{ 
                      flex:1,
                      padding:'8px 16px', 
                      background:'#ef4444', 
                      border:'none', 
                      borderRadius:6, 
                      color:'#fff', 
                      fontSize:13, 
                      fontWeight:700, 
                      cursor: (loading || !rejectionReason.trim()) ? 'not-allowed' : 'pointer',
                      opacity: (loading || !rejectionReason.trim()) ? 0.5 : 1
                    }}
                  >
                    {loading ? 'Rejecting...' : 'Confirm Rejection'}
                  </button>
                  <button 
                    onClick={() => {
                      setShowRejectDialog(false);
                      setRejectionReason('');
                    }}
                    disabled={loading}
                    style={{ 
                      padding:'8px 16px', 
                      background:'rgba(255,255,255,0.1)', 
                      border:'1px solid var(--border-subtle)', 
                      borderRadius:6, 
                      color:'var(--text-primary)', 
                      fontSize:13, 
                      fontWeight:600, 
                      cursor:'pointer'
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {canGeneratePO && !showPODialog && (
              <button 
                onClick={() => setShowPODialog(true)}
                disabled={loading}
                style={{ 
                  flex:1,
                  minWidth:200,
                  padding:'12px 24px', 
                  background:'linear-gradient(135deg, #6366f1, #8b5cf6)', 
                  border:'none', 
                  borderRadius:8, 
                  color:'#fff', 
                  fontSize:14, 
                  fontWeight:700, 
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.6 : 1
                }}
              >
                📄 Generate Purchase Order
              </button>
            )}

            {showPODialog && (
              <div style={{ flex:1, padding:'1rem', background:'rgba(99,102,241,0.1)', borderRadius:8, border:'1px solid #6366f1' }}>
                <p style={{ fontSize:'0.9rem', color:'var(--text-primary)', margin:'0 0 12px' }}>
                  Generate official Purchase Order? This will create a binding purchase order document.
                </p>
                <div style={{ display:'flex', gap:8 }}>
                  <button 
                    onClick={handleGeneratePO}
                    disabled={loading}
                    style={{ 
                      flex:1,
                      padding:'8px 16px', 
                      background:'#6366f1', 
                      border:'none', 
                      borderRadius:6, 
                      color:'#fff', 
                      fontSize:13, 
                      fontWeight:700, 
                      cursor: loading ? 'not-allowed' : 'pointer'
                    }}
                  >
                    {loading ? 'Generating...' : 'Confirm Generation'}
                  </button>
                  <button 
                    onClick={() => setShowPODialog(false)}
                    disabled={loading}
                    style={{ 
                      padding:'8px 16px', 
                      background:'rgba(255,255,255,0.1)', 
                      border:'1px solid var(--border-subtle)', 
                      borderRadius:6, 
                      color:'var(--text-primary)', 
                      fontSize:13, 
                      fontWeight:600, 
                      cursor:'pointer'
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {request.purchase_orders && (
              <div style={{ 
                flex:1, 
                padding:'1rem', 
                background:'rgba(16,185,129,0.1)', 
                borderRadius:8, 
                border:'1px solid #10b981',
                textAlign:'center'
              }}>
                <div style={{ fontSize:'1.2rem', marginBottom:4 }}>✅</div>
                <div style={{ fontSize:'0.9rem', fontWeight:700, color:'#10b981' }}>
                  Purchase Order: {request.purchase_orders.orderNo}
                </div>
                <div style={{ fontSize:'0.75rem', color:'var(--text-muted)', marginTop:4 }}>
                  Created: {formatDateTime(request.purchase_orders.createdAt)}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
