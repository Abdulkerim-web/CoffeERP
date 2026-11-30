import { useState, useEffect } from 'react';
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, RadialBarChart, RadialBar,
} from 'recharts';
import api from '../lib/api';

const COLORS = ['#6366f1','#10b981','#f97316','#f59e0b','#ec4899','#06b6d4','#8b5cf6','#14b8a6'];

const TABS = [
  { id:'overview',    icon:'📊', label:'Overview'   },
  { id:'finance',     icon:'💰', label:'Revenue & Finance' },
  { id:'coffee-sales',icon:'☕', label:'Coffee Sales & Pricing' },
  { id:'production',  icon:'🔥', label:'Production'  },
  { id:'customers',   icon:'🤝', label:'Customers'   },
  { id:'suppliers',   icon:'🌱', label:'Suppliers'   },
];

const RANGES = ['This Month','Last 3 Months','This Year'];

function KpiCard({ icon, label, value, sub, color }: { icon:string; label:string; value:string; sub?:string; color:string }) {
  return (
    <div className="card" style={{ padding:'1.2rem', borderLeft:`3px solid ${color}`, display:'flex', flexDirection:'column', gap:6 }}>
      <div style={{ fontSize:24 }}>{icon}</div>
      <div style={{ fontSize:11, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.08em', fontWeight:700 }}>{label}</div>
      <div style={{ fontSize:'1.6rem', fontWeight:900, color:'var(--text-primary)' }}>{value}</div>
      {sub && <div style={{ fontSize:11, color:'var(--text-muted)' }}>{sub}</div>}
    </div>
  );
}

const customTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background:'rgba(15,17,23,0.95)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:10, padding:'10px 14px' }}>
      <div style={{ color:'#a5b4fc', fontWeight:700, marginBottom:4 }}>{label}</div>
      {payload.map((p: any, i: number) => (
        <div key={i} style={{ color: p.color, fontSize:12 }}>{p.name}: <strong>{typeof p.value === 'number' ? p.value.toLocaleString() : p.value}</strong></div>
      ))}
    </div>
  );
};

export default function BiDashboardPage() {
  const [tab, setTab] = useState('overview');
  const [range, setRange] = useState('This Month');
  const [kpis, setKpis] = useState<any>(null);
  const [trend, setTrend] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [coffeeBreakdown, setCoffeeBreakdown] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    setLoading(true);
    try {
      const [dash, tr, inv, cust, supp, exp, ord, cb] = await Promise.allSettled([
        api.get('/reports/dashboard'),
        api.get('/reports/revenue-trend'),
        api.get('/reports/inventory'),
        api.get('/customers'),
        api.get('/suppliers'),
        api.get('/expenses/summary'),
        api.get('/reports/sales'),
        api.get('/reports/coffee-sales-breakdown'),
      ]);
      if (dash.status==='fulfilled') setKpis(dash.value.data?.data ?? dash.value.data);
      if (tr.status==='fulfilled')   setTrend(tr.value.data?.data ?? []);
      if (inv.status==='fulfilled')  setInventory(inv.value.data?.data?.lots ?? []);
      if (cust.status==='fulfilled') setCustomers(cust.value.data?.data?.customers ?? cust.value.data?.data ?? []);
      if (supp.status==='fulfilled') setSuppliers(supp.value.data?.data?.suppliers ?? supp.value.data?.data ?? []);
      if (exp.status==='fulfilled')  setExpenses(exp.value.data?.data ?? null);
      if (ord.status==='fulfilled')  setOrders(ord.value.data?.data?.orders ?? []);
      if (cb.status==='fulfilled')   setCoffeeBreakdown(cb.value.data?.data ?? null);
    } finally { setLoading(false); }
  }

  // Build chart data
  const trendData = trend.length ? trend : [
    { month:'Jul', revenue:0, orders:0 },{ month:'Aug', revenue:0, orders:0 },
    { month:'Sep', revenue:0, orders:0 },{ month:'Oct', revenue:0, orders:0 },
    { month:'Nov', revenue:0, orders:0 },{ month:'Dec', revenue:0, orders:0 },
  ];

  const statusCounts = orders.reduce((acc: any, o) => { acc[o.status] = (acc[o.status]||0)+1; return acc; }, {});
  const statusData = Object.entries(statusCounts).map(([name, value]) => ({ name, value }));

  const originStock: Record<string,number> = {};
  inventory.forEach((l:any) => { const k = l.origin?.name ?? 'Unknown'; originStock[k] = (originStock[k]||0) + Number(l.availableWeightKg||0); });
  const originData = Object.entries(originStock).map(([name, kg]) => ({ name, kg: Math.round(kg) })).sort((a,b)=>b.kg-a.kg).slice(0,8);

  const topCustomers = [...customers].sort((a:any,b:any) => Number(b.totalRevenue||b.totalAmount||0)-Number(a.totalRevenue||a.totalAmount||0)).slice(0,10)
    .map((c:any) => ({ name: c.name?.slice(0,20), revenue: Number(c.totalRevenue||c.totalAmount||0) }));

  const expCats = expenses?.byCategory ?? [];

  const totalRev = Number(kpis?.totalRevenue || kpis?.monthlyRevenue || 0);
  const totalExp = Number(expenses?.totalExpenses || 0);
  const netProfit = totalRev - totalExp;

  if (loading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:400, flexDirection:'column', gap:16 }}>
      <div style={{ width:48, height:48, border:'3px solid #6366f1', borderTopColor:'transparent', borderRadius:'50%', animation:'spin 0.8s linear infinite' }}/>
      <div style={{ color:'var(--text-muted)' }}>Loading Business Intelligence...</div>
    </div>
  );

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:20 }}>

      {/* Header */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
        <div>
          <h1 style={{ margin:0, fontWeight:900, fontSize:'1.5rem' }}>📊 Business Intelligence Dashboard</h1>
          <div style={{ color:'var(--text-muted)', fontSize:13, marginTop:4 }}>Live analytics across all business operations</div>
        </div>
        <div style={{ display:'flex', gap:8, alignItems:'center' }}>
          {RANGES.map(r => (
            <button key={r} onClick={()=>setRange(r)} style={{ padding:'6px 14px', borderRadius:20, border:'1px solid rgba(255,255,255,0.1)', background: range===r?'#6366f1':'transparent', color: range===r?'#fff':'var(--text-muted)', fontSize:12, cursor:'pointer', fontWeight:600 }}>{r}</button>
          ))}
          <button onClick={()=>window.print()} style={{ padding:'6px 14px', borderRadius:20, border:'1px solid rgba(16,185,129,0.4)', background:'rgba(16,185,129,0.1)', color:'#10b981', fontSize:12, cursor:'pointer', fontWeight:700 }}>⬇️ Export PDF</button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display:'flex', gap:4, background:'rgba(255,255,255,0.03)', padding:4, borderRadius:12 }}>
        {TABS.map(t => (
          <button key={t.id} onClick={()=>setTab(t.id)} style={{ flex:1, padding:'8px 12px', borderRadius:9, border:'none', background: tab===t.id?'rgba(99,102,241,0.2)':'transparent', color: tab===t.id?'#a5b4fc':'var(--text-muted)', fontWeight: tab===t.id?700:400, cursor:'pointer', fontSize:12, transition:'all 0.2s', display:'flex', alignItems:'center', justifyContent:'center', gap:6 }}>
            <span>{t.icon}</span><span style={{ display:'none', ['@media(min-width:768px)' as any]:{ display:'block' } }}>{t.label}</span><span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* ── Tab: Overview ───────────────────────────────── */}
      {tab==='overview' && (
        <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
          {/* KPI Grid */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(160px, 1fr))', gap:12 }}>
            <KpiCard icon="💰" label="Total Revenue" value={`ETB ${(totalRev/1000).toFixed(0)}K`} sub="This period" color="#10b981"/>
            <KpiCard icon="📋" label="Active Orders" value={String(kpis?.activeOrders??0)} sub={`${kpis?.weeklyOrders??0} this week`} color="#6366f1"/>
            <KpiCard icon="📦" label="Total Stock" value={`${((kpis?.totalStockKg||0)/1000).toFixed(1)}T`} sub="kg in inventory" color="#f97316"/>
            <KpiCard icon="👥" label="Employees" value={String(kpis?.activeEmployees??0)} sub="active staff" color="#06b6d4"/>
            <KpiCard icon="✅" label="Pending Approvals" value={String(kpis?.pendingApprovals??0)} sub="awaiting action" color={kpis?.pendingApprovals>0?'#f59e0b':'#10b981'}/>
            <KpiCard icon="⚠️" label="Overdue Invoices" value={String(kpis?.overduePayments??0)} sub="customers" color={kpis?.overduePayments>0?'#ef4444':'#10b981'}/>
          </div>
          {/* Charts row */}
          <div style={{ display:'grid', gridTemplateColumns:'2fr 1fr', gap:16 }}>
            <div className="card" style={{ padding:'1.2rem' }}>
              <div style={{ fontWeight:800, marginBottom:12, fontSize:14 }}>📈 Revenue Trend</div>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)"/>
                  <XAxis dataKey="month" stroke="#6b7280" tick={{ fill:'#9ca3af', fontSize:11 }}/>
                  <YAxis stroke="#6b7280" tick={{ fill:'#9ca3af', fontSize:10 }} tickFormatter={v=>`${(v/1000).toFixed(0)}K`}/>
                  <Tooltip content={customTooltip}/>
                  <Area type="monotone" dataKey="revenue" name="Revenue (ETB)" stroke="#6366f1" fill="url(#revGrad)" strokeWidth={2}/>
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="card" style={{ padding:'1.2rem' }}>
              <div style={{ fontWeight:800, marginBottom:12, fontSize:14 }}>📋 Order Status</div>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={statusData.length?statusData:[{name:'No data',value:1}]} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={3} dataKey="value">
                    {(statusData.length?statusData:[{name:'No data',value:1}]).map((_:any, i:number) => <Cell key={i} fill={COLORS[i%COLORS.length]}/>)}
                  </Pie>
                  <Tooltip content={customTooltip}/>
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize:11 }}/>
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* ── Tab: Finance ─────────────────────────────────── */}
      {tab==='finance' && (
        <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
          {/* P&L summary */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12 }}>
            <div className="card" style={{ padding:'1.2rem', borderLeft:'3px solid #10b981', textAlign:'center' }}>
              <div style={{ fontSize:11, color:'var(--text-muted)', textTransform:'uppercase', fontWeight:700, marginBottom:8 }}>💰 Total Revenue</div>
              <div style={{ fontSize:'1.8rem', fontWeight:900, color:'#10b981' }}>ETB {totalRev.toLocaleString()}</div>
            </div>
            <div className="card" style={{ padding:'1.2rem', borderLeft:'3px solid #ef4444', textAlign:'center' }}>
              <div style={{ fontSize:11, color:'var(--text-muted)', textTransform:'uppercase', fontWeight:700, marginBottom:8 }}>💸 Total Expenses</div>
              <div style={{ fontSize:'1.8rem', fontWeight:900, color:'#ef4444' }}>ETB {totalExp.toLocaleString()}</div>
            </div>
            <div className="card" style={{ padding:'1.2rem', borderLeft:`3px solid ${netProfit>=0?'#6366f1':'#f97316'}`, textAlign:'center' }}>
              <div style={{ fontSize:11, color:'var(--text-muted)', textTransform:'uppercase', fontWeight:700, marginBottom:8 }}>📊 Net Profit / Loss</div>
              <div style={{ fontSize:'1.8rem', fontWeight:900, color:netProfit>=0?'#6366f1':'#f97316' }}>ETB {netProfit.toLocaleString()}</div>
              <div style={{ fontSize:11, color:'var(--text-muted)', marginTop:4 }}>{totalRev>0?`${((netProfit/totalRev)*100).toFixed(1)}% margin`:''}</div>
            </div>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
            <div className="card" style={{ padding:'1.2rem' }}>
              <div style={{ fontWeight:800, marginBottom:12, fontSize:14 }}>📅 Monthly Revenue</div>
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="revG2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)"/>
                  <XAxis dataKey="month" stroke="#6b7280" tick={{ fill:'#9ca3af', fontSize:11 }}/>
                  <YAxis stroke="#6b7280" tick={{ fill:'#9ca3af', fontSize:10 }} tickFormatter={v=>`${(v/1000).toFixed(0)}K`}/>
                  <Tooltip content={customTooltip}/>
                  <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#10b981" fill="url(#revG2)" strokeWidth={2}/>
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="card" style={{ padding:'1.2rem' }}>
              <div style={{ fontWeight:800, marginBottom:12, fontSize:14 }}>💸 Expenses by Category</div>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={expCats.length?expCats:[{category:'No data',amount:0}]} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)"/>
                  <XAxis type="number" stroke="#6b7280" tick={{ fill:'#9ca3af', fontSize:10 }} tickFormatter={v=>`${(v/1000).toFixed(0)}K`}/>
                  <YAxis type="category" dataKey="category" stroke="#6b7280" tick={{ fill:'#9ca3af', fontSize:10 }} width={90}/>
                  <Tooltip content={customTooltip}/>
                  <Bar dataKey="amount" name="Amount (ETB)" radius={[0,4,4,0]}>
                    {expCats.map((_:any,i:number) => <Cell key={i} fill={COLORS[i%COLORS.length]}/>)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* ── Tab: Production ──────────────────────────────── */}
      {tab==='production' && (
        <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12 }}>
            {[
              { label:'Stock in Warehouse', value:`${((kpis?.totalStockKg||0)/1000).toFixed(1)} T`, icon:'📦', color:'#f97316' },
              { label:'Machines in Maintenance', value:String(kpis?.machinesInMaintenance??0), icon:'⚙️', color:(kpis?.machinesInMaintenance||0)>0?'#f59e0b':'#10b981' },
              { label:'Inventory Lots', value:`${originData.length} origins`, icon:'🌍', color:'#6366f1' },
            ].map((k,i) => <KpiCard key={i} {...k}/>)}
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
            <div className="card" style={{ padding:'1.2rem' }}>
              <div style={{ fontWeight:800, marginBottom:12, fontSize:14 }}>🌍 Stock by Origin (kg)</div>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={originData.length?originData:[{name:'No stock',kg:0}]}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)"/>
                  <XAxis dataKey="name" stroke="#6b7280" tick={{ fill:'#9ca3af', fontSize:9 }} angle={-30} textAnchor="end" height={50}/>
                  <YAxis stroke="#6b7280" tick={{ fill:'#9ca3af', fontSize:10 }}/>
                  <Tooltip content={customTooltip}/>
                  <Bar dataKey="kg" name="Stock (kg)" radius={[4,4,0,0]}>
                    {originData.map((_:any,i:number) => <Cell key={i} fill={COLORS[i%COLORS.length]}/>)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="card" style={{ padding:'1.2rem' }}>
              <div style={{ fontWeight:800, marginBottom:12, fontSize:14 }}>📅 Orders per Month</div>
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)"/>
                  <XAxis dataKey="month" stroke="#6b7280" tick={{ fill:'#9ca3af', fontSize:11 }}/>
                  <YAxis stroke="#6b7280" tick={{ fill:'#9ca3af', fontSize:10 }}/>
                  <Tooltip content={customTooltip}/>
                  <Line type="monotone" dataKey="orders" name="Orders" stroke="#f97316" strokeWidth={2} dot={{ r:4, fill:'#f97316' }}/>
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          {/* Inventory table */}
          <div className="card" style={{ padding:'1.2rem' }}>
            <div style={{ fontWeight:800, marginBottom:12, fontSize:14 }}>📦 Active Stock Lots</div>
            <div style={{ overflowX:'auto' }}>
              <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}>
                <thead><tr style={{ borderBottom:'1px solid rgba(255,255,255,0.08)' }}>
                  {['Lot Number','Origin','Type','Available (kg)','Status'].map(h => <th key={h} style={{ padding:'8px 12px', textAlign:'left', color:'var(--text-muted)', fontWeight:700, fontSize:11, textTransform:'uppercase' }}>{h}</th>)}
                </tr></thead>
                <tbody>
                  {inventory.slice(0,10).map((l:any,i:number) => (
                    <tr key={i} style={{ borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
                      <td style={{ padding:'8px 12px', color:'#a5b4fc', fontWeight:600 }}>{l.lotNumber??'—'}</td>
                      <td style={{ padding:'8px 12px' }}>{l.origin?.name??'—'}</td>
                      <td style={{ padding:'8px 12px' }}><span style={{ padding:'2px 8px', borderRadius:20, background:'rgba(99,102,241,0.1)', color:'#a5b4fc', fontSize:11 }}>{l.type??'—'}</span></td>
                      <td style={{ padding:'8px 12px', fontWeight:700, color:'#10b981' }}>{Number(l.availableWeightKg||0).toFixed(1)}</td>
                      <td style={{ padding:'8px 12px' }}><span style={{ padding:'2px 8px', borderRadius:20, background:'rgba(16,185,129,0.1)', color:'#10b981', fontSize:11 }}>Active</span></td>
                    </tr>
                  ))}
                  {!inventory.length && <tr><td colSpan={5} style={{ padding:'24px', textAlign:'center', color:'var(--text-muted)' }}>No inventory lots found</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── Tab: Customers ───────────────────────────────── */}
      {tab==='customers' && (
        <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
          {topCustomers.length > 0 && (() => {
            const totalCustRev = topCustomers.reduce((s,c)=>s+c.revenue,0);
            const top3Share = topCustomers.slice(0,3).reduce((s,c)=>s+c.revenue,0);
            const concentration = totalCustRev > 0 ? ((top3Share/totalCustRev)*100).toFixed(1) : '0';
            return (
              <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12 }}>
                <KpiCard icon="🤝" label="Total Customers" value={String(customers.length)} color="#6366f1"/>
                <KpiCard icon="🏆" label="Top Customer" value={topCustomers[0]?.name?.slice(0,16)??'—'} sub={`ETB ${topCustomers[0]?.revenue?.toLocaleString()??0}`} color="#10b981"/>
                <KpiCard icon="📊" label="Top 3 Revenue Share" value={`${concentration}%`} sub="of total revenue" color="#f97316"/>
              </div>
            );
          })()}
          <div className="card" style={{ padding:'1.2rem' }}>
            <div style={{ fontWeight:800, marginBottom:12, fontSize:14 }}>🏆 Top 10 Customers by Revenue</div>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={topCustomers.length?topCustomers:[{name:'No data',revenue:0}]} layout="vertical">
                <defs><linearGradient id="custG" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#6366f1"/><stop offset="100%" stopColor="#8b5cf6"/></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)"/>
                <XAxis type="number" stroke="#6b7280" tick={{ fill:'#9ca3af', fontSize:10 }} tickFormatter={v=>`${(v/1000).toFixed(0)}K`}/>
                <YAxis type="category" dataKey="name" stroke="#6b7280" tick={{ fill:'#9ca3af', fontSize:11 }} width={130}/>
                <Tooltip content={customTooltip}/>
                <Bar dataKey="revenue" name="Revenue (ETB)" fill="url(#custG)" radius={[0,4,4,0]}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="card" style={{ padding:'1.2rem' }}>
            <div style={{ fontWeight:800, marginBottom:12, fontSize:14 }}>📋 Customer Directory</div>
            <div style={{ overflowX:'auto' }}>
              <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}>
                <thead><tr style={{ borderBottom:'1px solid rgba(255,255,255,0.08)' }}>
                  {['Customer','Type','Total Orders','Total Revenue','Status'].map(h=><th key={h} style={{ padding:'8px 12px', textAlign:'left', color:'var(--text-muted)', fontWeight:700, fontSize:11, textTransform:'uppercase' }}>{h}</th>)}
                </tr></thead>
                <tbody>
                  {customers.slice(0,15).map((c:any,i:number)=>(
                    <tr key={i} style={{ borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
                      <td style={{ padding:'8px 12px' }}><div style={{ fontWeight:700 }}>{c.name}</div><div style={{ fontSize:11, color:'var(--text-muted)' }}>{c.email??''}</div></td>
                      <td style={{ padding:'8px 12px' }}><span style={{ padding:'2px 8px', borderRadius:20, background:'rgba(99,102,241,0.1)', color:'#a5b4fc', fontSize:11 }}>{c.type??'LOCAL'}</span></td>
                      <td style={{ padding:'8px 12px', fontWeight:600 }}>{c.totalOrders??0}</td>
                      <td style={{ padding:'8px 12px', fontWeight:700, color:'#10b981' }}>ETB {Number(c.totalRevenue||c.totalAmount||0).toLocaleString()}</td>
                      <td style={{ padding:'8px 12px' }}><span style={{ padding:'2px 8px', borderRadius:20, background:'rgba(16,185,129,0.1)', color:'#10b981', fontSize:11 }}>{c.status??'ACTIVE'}</span></td>
                    </tr>
                  ))}
                  {!customers.length && <tr><td colSpan={5} style={{ padding:'24px', textAlign:'center', color:'var(--text-muted)' }}>No customers found</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── Tab: Coffee Sales & Pricing ──────────────────── */}
      {tab==='coffee-sales' && coffeeBreakdown && (
        <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(180px, 1fr))', gap:12 }}>
            <KpiCard icon="📦" label="Total Orders" value={String(coffeeBreakdown.summary?.totalOrders ?? 0)} color="#6366f1"/>
            <KpiCard icon="⚖️" label="Total Volume Sold" value={`${Number(coffeeBreakdown.summary?.totalVolumeKg ?? 0).toLocaleString()} kg`} color="#10b981"/>
            <KpiCard icon="💰" label="Line Subtotal" value={`ETB ${Number(coffeeBreakdown.summary?.totalSubtotalETB ?? 0).toLocaleString()}`} color="#f59e0b"/>
            <KpiCard icon="🧾" label="Total Order Value (incl. VAT)" value={`ETB ${Number(coffeeBreakdown.summary?.totalOrderValueETB ?? 0).toLocaleString()}`} color="#8b5cf6"/>
          </div>

          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
            <div className="card" style={{ padding:'1.2rem' }}>
              <div style={{ fontWeight:800, marginBottom:12, fontSize:14 }}>🌍 Sales by Coffee Origin (Revenue ETB vs Volume kg)</div>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={coffeeBreakdown.byOrigin || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)"/>
                  <XAxis dataKey="name" stroke="#64748b" fontSize={11}/>
                  <YAxis stroke="#64748b" fontSize={11}/>
                  <Tooltip content={customTooltip}/>
                  <Bar dataKey="revenueETB" name="Revenue (ETB)" fill="#6366f1" radius={[4,4,0,0]}/>
                  <Bar dataKey="volumeKg" name="Volume (kg)" fill="#10b981" radius={[4,4,0,0]}/>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="card" style={{ padding:'1.2rem' }}>
              <div style={{ fontWeight:800, marginBottom:12, fontSize:14 }}>🌱 Raw vs Roasted Coffee Revenue</div>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={coffeeBreakdown.byCategory || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)"/>
                  <XAxis dataKey="name" stroke="#64748b" fontSize={11}/>
                  <YAxis stroke="#64748b" fontSize={11}/>
                  <Tooltip content={customTooltip}/>
                  <Bar dataKey="revenueETB" name="Revenue (ETB)" fill="#f59e0b" radius={[4,4,0,0]}/>
                  <Bar dataKey="volumeKg" name="Volume (kg)" fill="#06b6d4" radius={[4,4,0,0]}/>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div style={{ display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:16 }}>
            {[
              { title: '🔥 By Roast Level', rows: coffeeBreakdown.byRoastLevel || [] },
              { title: '🫘 By Product Form', rows: coffeeBreakdown.byProductForm || [] },
              { title: '📦 By Packaging Type', rows: coffeeBreakdown.byPackaging || [] },
            ].map((panel) => (
              <div key={panel.title} className="card" style={{ padding:'1.1rem' }}>
                <div style={{ fontWeight:800, marginBottom:10, fontSize:13.5 }}>{panel.title}</div>
                {panel.rows.length === 0 ? (
                  <div style={{ fontSize:12, color:'var(--text-muted)', padding:'12px 0' }}>No roasted sales data yet.</div>
                ) : (
                  <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                    {panel.rows.map((r: any) => (
                      <div key={r.name} style={{ display:'flex', justifyContent:'space-between', fontSize:12.5, padding:'6px 8px', borderRadius:6, background:'rgba(255,255,255,0.03)' }}>
                        <span style={{ fontWeight:700 }}>{String(r.name).replace(/_/g, ' ')}</span>
                        <span>{r.volumeKg} kg · <strong style={{ color:'#f59e0b' }}>ETB {Number(r.revenueETB).toLocaleString()}</strong></span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="card" style={{ padding:'1.2rem' }}>
            <div style={{ fontWeight:800, marginBottom:12, fontSize:14 }}>🏆 Top Selling Coffee Configurations</div>
            <div style={{ overflowX:'auto' }}>
              <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}>
                <thead>
                  <tr style={{ borderBottom:'1px solid rgba(255,255,255,0.08)' }}>
                    {['Configuration','Category','Volume (kg)','Avg Price / kg','Revenue (ETB)'].map((h) => (
                      <th key={h} style={{ padding:'8px 12px', textAlign:'left', color:'var(--text-muted)', fontWeight:700, fontSize:11, textTransform:'uppercase' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(coffeeBreakdown.topConfigurations || []).map((c: any, idx: number) => (
                    <tr key={idx} style={{ borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
                      <td style={{ padding:'8px 12px', fontWeight:700 }}>{c.label}</td>
                      <td style={{ padding:'8px 12px' }}>{c.category}</td>
                      <td style={{ padding:'8px 12px' }}>{c.volumeKg.toLocaleString()} kg</td>
                      <td style={{ padding:'8px 12px' }}>ETB {c.avgPricePerKg.toLocaleString()}</td>
                      <td style={{ padding:'8px 12px', fontWeight:800, color:'#10b981' }}>ETB {c.revenueETB.toLocaleString()}</td>
                    </tr>
                  ))}
                  {!(coffeeBreakdown.topConfigurations || []).length && (
                    <tr><td colSpan={5} style={{ padding:'24px', textAlign:'center', color:'var(--text-muted)' }}>No coffee sales recorded yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── Tab: Suppliers ───────────────────────────────── */}
      {tab==='suppliers' && (
        <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12 }}>
            <KpiCard icon="🌱" label="Total Suppliers" value={String(suppliers.length)} color="#10b981"/>
            <KpiCard icon="⭐" label="Avg Quality Rating" value={suppliers.length?`${(suppliers.reduce((s:number,x:any)=>s+Number(x.qualityRating||x.rating||0),0)/suppliers.length).toFixed(1)}/5`:'—'} color="#f59e0b"/>
            <KpiCard icon="📦" label="Active Suppliers" value={String(suppliers.filter((s:any)=>s.status!=='INACTIVE').length)} color="#6366f1"/>
          </div>
          <div className="card" style={{ padding:'1.2rem' }}>
            <div style={{ fontWeight:800, marginBottom:12, fontSize:14 }}>🌱 Supplier Performance Scorecard</div>
            <div style={{ overflowX:'auto' }}>
              <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}>
                <thead><tr style={{ borderBottom:'1px solid rgba(255,255,255,0.08)' }}>
                  {['Supplier','Location','Total Orders','Quality Rating','Payment Terms','Status'].map(h=><th key={h} style={{ padding:'8px 12px', textAlign:'left', color:'var(--text-muted)', fontWeight:700, fontSize:11, textTransform:'uppercase' }}>{h}</th>)}
                </tr></thead>
                <tbody>
                  {suppliers.slice(0,15).map((s:any,i:number)=>{
                    const rating = Number(s.qualityRating||s.rating||0);
                    return (
                      <tr key={i} style={{ borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
                        <td style={{ padding:'8px 12px' }}><div style={{ fontWeight:700 }}>{s.name}</div><div style={{ fontSize:11, color:'var(--text-muted)' }}>{s.email??''}</div></td>
                        <td style={{ padding:'8px 12px', color:'var(--text-muted)', fontSize:12 }}>{s.city??s.location??'—'}</td>
                        <td style={{ padding:'8px 12px', fontWeight:600 }}>{s.totalOrders??s._count?.purchaseOrders??0}</td>
                        <td style={{ padding:'8px 12px' }}>
                          <div style={{ display:'flex', gap:2 }}>
                            {[1,2,3,4,5].map(n=><span key={n} style={{ color: n<=rating?'#f59e0b':'rgba(255,255,255,0.15)', fontSize:14 }}>★</span>)}
                          </div>
                        </td>
                        <td style={{ padding:'8px 12px', fontSize:12 }}>{s.paymentTerms??'—'}</td>
                        <td style={{ padding:'8px 12px' }}><span style={{ padding:'2px 8px', borderRadius:20, background: s.status==='INACTIVE'?'rgba(239,68,68,0.1)':'rgba(16,185,129,0.1)', color: s.status==='INACTIVE'?'#ef4444':'#10b981', fontSize:11 }}>{s.status??'ACTIVE'}</span></td>
                      </tr>
                    );
                  })}
                  {!suppliers.length && <tr><td colSpan={6} style={{ padding:'24px', textAlign:'center', color:'var(--text-muted)' }}>No suppliers found</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
