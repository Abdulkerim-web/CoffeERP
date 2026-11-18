import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import CreateSupplierModal from '../components/CreateSupplierModal';
import { Badge } from '../components/Modal';

const th = { padding:'0.7rem 1rem', textAlign:'left' as const, fontSize:'0.7rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase' as const, letterSpacing:'0.08em', borderBottom:'1px solid var(--border-subtle)', whiteSpace:'nowrap' as const };
const td = { padding:'0.75rem 1rem', fontSize:'0.83rem', color:'var(--text-secondary)', borderBottom:'1px solid rgba(255,255,255,0.03)' };

export default function SuppliersPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoad] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => { load(); }, []);
  
  async function load() {
    setLoad(true);
    try { 
      const r = await api.get('/suppliers'); 
      setData(Array.isArray(r.data?.data) ? r.data.data : []); 
    } catch { 
      setData([]); 
    } finally { 
      setLoad(false); 
    }
  }

  function renderRating(supplier: any) {
    if (supplier.totalEvaluations === 0) {
      return <span style={{ fontSize: '0.75rem', fontStyle: 'italic', color: 'var(--text-muted)' }}>Not rated</span>;
    }
    return (
      <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
        <span style={{ color: '#fbbf24' }}>★</span>
        <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{supplier.rating.toFixed(1)}</span>
        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>({supplier.totalEvaluations})</span>
      </span>
    );
  }

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>🌿 Suppliers</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>
            {data.length} registered suppliers
          </p>
        </div>
        <button 
          onClick={() => setOpen(true)} 
          style={{ 
            padding:'10px 24px', 
            background:'linear-gradient(135deg,#10b981,#059669)', 
            border:'none', 
            borderRadius:8, 
            color:'#fff', 
            fontSize:14, 
            fontWeight:700, 
            cursor:'pointer' 
          }}
        >
          + Register New Supplier
        </button>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:12 }}>
        {Object.entries(data.reduce((acc:any,s:any)=>{ 
          acc[s.region||'Other']=(acc[s.region||'Other']||0)+1; 
          return acc; 
        },{})).slice(0,4).map(([r,n])=>(
          <div key={r} className="card" style={{ padding:'1rem', borderTop:'3px solid #10b981', textAlign:'center' }}>
            <div style={{ fontSize:20, marginBottom:4 }}>🗺️</div>
            <div style={{ fontSize:24, fontWeight:900, color:'var(--text-primary)' }}>{n as number}</div>
            <div style={{ fontSize:11, color:'var(--text-muted)', fontWeight:600 }}>{r}</div>
          </div>
        ))}
      </div>

      <div className="card" style={{ padding:0, overflow:'hidden' }}>
        <div style={{ overflowX:'auto' }}>
          {loading ? (
            <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>Loading...</div>
          ) : data.length===0 ? (
            <div style={{ padding:'3rem', textAlign:'center', color:'var(--text-muted)' }}>No suppliers yet.</div>
          ) : (
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead>
                <tr>{['ID','Name','Contact','Phone','Email','Region','Rating','Status',''].map(h=><th key={h} style={th}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {data.map((s:any)=>(
                  <tr 
                    key={s.id} 
                    onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}} 
                    onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background='transparent'}}
                  >
                    <td style={{...td,color:'#10b981',fontWeight:700,fontSize:'0.75rem'}}>{s.supplierId}</td>
                    <td style={{...td,fontWeight:600,color:'var(--text-primary)'}}>{s.name}</td>
                    <td style={td}>{s.contactPerson||'—'}</td>
                    <td style={td}>{s.phone}</td>
                    <td style={td}>{s.email||'—'}</td>
                    <td style={td}>
                      <span style={{ 
                        padding:'2px 8px', 
                        borderRadius:20, 
                        fontSize:10, 
                        fontWeight:700, 
                        background:'rgba(16,185,129,.12)', 
                        color:'#10b981' 
                      }}>
                        {s.region||'—'}
                      </span>
                    </td>
                    <td style={td}>{renderRating(s)}</td>
                    <td style={td}><Badge status={s.isActive!==false?'ACTIVE':'INACTIVE'}/></td>
                    <td style={td}>
                      <button
                        onClick={() => navigate(`/suppliers/${s.id}`)}
                        style={{
                          padding: '6px 12px',
                          background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                          border: 'none',
                          borderRadius: 6,
                          color: '#fff',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        View →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <CreateSupplierModal 
        open={open} 
        onClose={() => setOpen(false)} 
        onSuccess={() => { setOpen(false); load(); }} 
      />
    </div>
  );
}
