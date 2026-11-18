import { useEffect, useState } from 'react';
import api from '../lib/api';

export default function SupplierPortalPage() {
  const [dashboard, setDashboard] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'orders' | 'deliveries' | 'quality' | 'payments'>('dashboard');

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    setLoading(true);
    try {
      const r = await api.get('/supplier-portal/dashboard');
      setDashboard(r.data?.data || r.data);
    } catch (err: any) {
      console.error('Error loading dashboard:', err);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div style={{ padding:'2rem', textAlign:'center' }}>
        <div style={{ fontSize:48, marginBottom:12 }}>⏳</div>
        <div style={{ color:'var(--text-muted)' }}>Loading supplier portal...</div>
      </div>
    );
  }

  const stats = dashboard?.statistics || {};
  const supplier = dashboard?.supplier || {};

  return (
    <div style={{ padding:'1.5rem' }}>
      {/* Header */}
      <div style={{ marginBottom:'2rem' }}>
        <h1 style={{ fontSize:'1.75rem', fontWeight:800, color:'var(--text-primary)', margin:0, marginBottom:8 }}>
          Welcome, {supplier.name}
        </h1>
        <div style={{ display:'flex', alignItems:'center', gap:16, flexWrap:'wrap' }}>
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            <span style={{ color:'var(--text-muted)', fontSize:14 }}>Supplier ID:</span>
            <span style={{ fontWeight:700, color:'#6366f1' }}>{supplier.supplierId}</span>
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            <span style={{ color:'var(--text-muted)', fontSize:14 }}>Rating:</span>
            <span style={{ fontWeight:700, color:'#f59e0b' }}>{'⭐'.repeat(Math.round(supplier.rating || 0))}</span>
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            <span style={{ color:'var(--text-muted)', fontSize:14 }}>Performance:</span>
            <span style={{ fontWeight:700, color:'#10b981' }}>{Math.round(supplier.performanceScore || 0)}%</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display:'flex', gap:8, marginBottom:'1.5rem', borderBottom:'1px solid rgba(255,255,255,0.08)' }}>
        {[
          { id:'dashboard', label:'Dashboard', icon:'📊' },
          { id:'orders', label:'Purchase Orders', icon:'📋' },
          { id:'deliveries', label:'Deliveries', icon:'🚚' },
          { id:'quality', label:'Quality Results', icon:'🔬' },
          { id:'payments', label:'Payments', icon:'💰' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            style={{
              padding:'12px 20px',
              background:activeTab === tab.id ? 'rgba(99,102,241,0.15)' : 'transparent',
              border:'none',
              borderBottom:activeTab === tab.id ? '2px solid #6366f1' : '2px solid transparent',
              color:activeTab === tab.id ? '#a5b4fc' : 'var(--text-muted)',
              fontWeight:activeTab === tab.id ? 700 : 500,
              fontSize:14,
              cursor:'pointer',
              transition:'all 0.2s',
            }}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* Dashboard Tab */}
      {activeTab === 'dashboard' && (
        <div>
          {/* Statistics Cards */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(220px, 1fr))', gap:'1rem', marginBottom:'2rem' }}>
            <div className="card" style={{ padding:'1.25rem' }}>
              <div style={{ fontSize:32, marginBottom:8 }}>📦</div>
              <div style={{ fontSize:28, fontWeight:800, color:'#6366f1', marginBottom:4 }}>
                {stats.totalOrders || 0}
              </div>
              <div style={{ fontSize:13, color:'var(--text-muted)', fontWeight:600 }}>Total Orders</div>
            </div>

            <div className="card" style={{ padding:'1.25rem' }}>
              <div style={{ fontSize:32, marginBottom:8 }}>⏳</div>
              <div style={{ fontSize:28, fontWeight:800, color:'#f59e0b', marginBottom:4 }}>
                {stats.pendingOrders || 0}
              </div>
              <div style={{ fontSize:13, color:'var(--text-muted)', fontWeight:600 }}>Pending Orders</div>
            </div>

            <div className="card" style={{ padding:'1.25rem' }}>
              <div style={{ fontSize:32, marginBottom:8 }}>✅</div>
              <div style={{ fontSize:28, fontWeight:800, color:'#10b981', marginBottom:4 }}>
                {stats.completedDeliveries || 0}
              </div>
              <div style={{ fontSize:13, color:'var(--text-muted)', fontWeight:600 }}>Completed Deliveries</div>
            </div>

            <div className="card" style={{ padding:'1.25rem' }}>
              <div style={{ fontSize:32, marginBottom:8 }}>🔬</div>
              <div style={{ fontSize:28, fontWeight:800, color:'#8b5cf6', marginBottom:4 }}>
                {stats.qualityPassRate || 0}%
              </div>
              <div style={{ fontSize:13, color:'var(--text-muted)', fontWeight:600 }}>Quality Pass Rate</div>
            </div>
          </div>

          {/* Recent Orders */}
          <div className="card" style={{ padding:'1.5rem', marginBottom:'1.5rem' }}>
            <h2 style={{ fontSize:'1.1rem', fontWeight:800, marginBottom:'1rem' }}>📋 Recent Purchase Orders</h2>
            {dashboard?.recentOrders?.length === 0 && (
              <div style={{ textAlign:'center', padding:'2rem', color:'var(--text-muted)' }}>
                No purchase orders yet
              </div>
            )}
            {dashboard?.recentOrders?.map((order: any) => (
              <div key={order.id} style={{
                padding:'1rem',
                marginBottom:'0.75rem',
                background:'rgba(255,255,255,0.02)',
                borderRadius:8,
                border:'1px solid rgba(255,255,255,0.05)',
              }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'start', marginBottom:8 }}>
                  <div>
                    <div style={{ fontWeight:700, color:'#a5b4fc', marginBottom:4 }}>{order.orderNo}</div>
                    <div style={{ fontSize:13, color:'var(--text-muted)' }}>
                      {order.quantityKg.toLocaleString()} kg • ETB {order.totalAmount.toLocaleString()}
                    </div>
                  </div>
                  <div style={{
                    padding:'4px 12px',
                    background:order.status === 'SENT' ? 'rgba(249,115,22,0.15)' : 'rgba(16,185,129,0.15)',
                    color:order.status === 'SENT' ? '#fb923c' : '#10b981',
                    borderRadius:20,
                    fontSize:11,
                    fontWeight:700,
                  }}>
                    {order.status}
                  </div>
                </div>
                {order.deliveryDate && (
                  <div style={{ fontSize:12, color:'var(--text-muted)' }}>
                    Expected: {new Date(order.deliveryDate).toLocaleDateString()}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Recent Deliveries */}
          <div className="card" style={{ padding:'1.5rem' }}>
            <h2 style={{ fontSize:'1.1rem', fontWeight:800, marginBottom:'1rem' }}>🚚 Recent Deliveries</h2>
            {dashboard?.recentDeliveries?.length === 0 && (
              <div style={{ textAlign:'center', padding:'2rem', color:'var(--text-muted)' }}>
                No deliveries yet
              </div>
            )}
            {dashboard?.recentDeliveries?.map((delivery: any) => (
              <div key={delivery.id} style={{
                padding:'1rem',
                marginBottom:'0.75rem',
                background:'rgba(255,255,255,0.02)',
                borderRadius:8,
                border:'1px solid rgba(255,255,255,0.05)',
              }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'start', marginBottom:8 }}>
                  <div>
                    <div style={{ fontWeight:700, color:'#a5b4fc', marginBottom:4 }}>{delivery.grnNo}</div>
                    <div style={{ fontSize:13, color:'var(--text-muted)' }}>
                      {delivery.netWeightKg.toLocaleString()} kg • {delivery.numberOfBags} bags
                    </div>
                  </div>
                  <div style={{
                    padding:'4px 12px',
                    background:delivery.status === 'CONFIRMED' ? 'rgba(16,185,129,0.15)' : 'rgba(249,115,22,0.15)',
                    color:delivery.status === 'CONFIRMED' ? '#10b981' : '#fb923c',
                    borderRadius:20,
                    fontSize:11,
                    fontWeight:700,
                  }}>
                    {delivery.status}
                  </div>
                </div>
                <div style={{ fontSize:12, color:'var(--text-muted)' }}>
                  Received: {new Date(delivery.receivedDate).toLocaleDateString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Other tabs would show filtered/detailed views */}
      {activeTab !== 'dashboard' && (
        <div className="card" style={{ padding:'3rem', textAlign:'center' }}>
          <div style={{ fontSize:48, marginBottom:16 }}>🚧</div>
          <div style={{ fontSize:18, fontWeight:700, color:'var(--text-primary)', marginBottom:8 }}>
            {activeTab === 'orders' && 'Purchase Orders'}
            {activeTab === 'deliveries' && 'Deliveries Management'}
            {activeTab === 'quality' && 'Quality Results'}
            {activeTab === 'payments' && 'Payment Information'}
          </div>
          <div style={{ color:'var(--text-muted)', fontSize:14 }}>
            Detailed view coming soon
          </div>
        </div>
      )}
    </div>
  );
}
