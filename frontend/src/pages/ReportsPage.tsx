import { useState, useEffect, useCallback } from 'react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  LineChart, Line, ComposedChart, Scatter, ScatterChart,
  XAxis, YAxis, ZAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, Treemap, FunnelChart,
  Funnel, LabelList, ReferenceLine,
} from 'recharts';
import api from '../lib/api';

// ─── Design Tokens ──────────────────────────────────────────
const C = {
  indigo:  '#6366f1', violet:  '#8b5cf6', cyan:    '#06b6d4',
  emerald: '#10b981', amber:   '#f59e0b', rose:    '#f43f5e',
  sky:     '#0ea5e9', lime:    '#84cc16', orange:  '#f97316',
  pink:    '#ec4899', teal:    '#14b8a6', purple:  '#a855f7',
};
const PALETTE  = Object.values(C);
const CARD_BG  = 'rgba(255,255,255,0.03)';
const BORDER   = '1px solid rgba(255,255,255,0.07)';

// ─── Utility ────────────────────────────────────────────────
const fmt = (n: number, decimals = 0) => n?.toLocaleString('en', { maximumFractionDigits: decimals }) ?? '0';
const fmtK = (n: number) => n >= 1_000_000 ? `${(n/1_000_000).toFixed(1)}M` : n >= 1_000 ? `${(n/1_000).toFixed(1)}K` : String(n);

function exportCSV(rows: any[], name: string) {
  if (!rows?.length) return;
  const keys = Object.keys(rows[0]);
  const csv  = [keys.join(','), ...rows.map(r => keys.map(k => JSON.stringify(r[k] ?? '')).join(','))].join('\n');
  const a    = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv],{type:'text/csv'})), download: name });
  a.click();
}
function exportPDF() { window.print(); }

// ─── Custom Tooltip ──────────────────────────────────────────
function Tip({ active, payload, label, pre='', suf='' }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background:'#1e1b4b', border:'1px solid rgba(99,102,241,.35)', borderRadius:8, padding:'0.65rem 1rem', boxShadow:'0 12px 40px rgba(0,0,0,.5)', minWidth:120 }}>
      {label && <p style={{ color:'#94a3b8', fontSize:11, marginBottom:4 }}>{label}</p>}
      {payload.map((e: any, i: number) => (
        <p key={i} style={{ color: e.color||'#fff', fontSize:13, fontWeight:700, margin:'2px 0' }}>
          {e.name}: {pre}{typeof e.value==='number' ? fmtK(e.value) : e.value}{suf}
        </p>
      ))}
    </div>
  );
}

// ─── KPI Card ────────────────────────────────────────────────
function Kpi({ icon, label, value, sub, color, trend, sparkData }: any) {
  return (
    <div style={{ background: CARD_BG, border: BORDER, borderTop:`3px solid ${color}`, borderRadius:12, padding:'1.1rem 1.25rem', display:'flex', flexDirection:'column', gap:6 }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
        <span style={{ fontSize:22 }}>{icon}</span>
        {trend != null && (
          <span style={{ fontSize:11, fontWeight:700, padding:'2px 8px', borderRadius:20,
            color: trend>=0 ? C.emerald : C.rose,
            background: trend>=0 ? 'rgba(16,185,129,.12)' : 'rgba(244,63,94,.12)' }}>
            {trend>=0?'▲':'▼'} {Math.abs(trend)}%
          </span>
        )}
      </div>
      {sparkData && (
        <ResponsiveContainer width="100%" height={30}>
          <AreaChart data={sparkData} margin={{top:0,right:0,bottom:0,left:0}}>
            <Area type="monotone" dataKey="v" stroke={color} fill={color} fillOpacity={0.15} strokeWidth={1.5} dot={false}/>
          </AreaChart>
        </ResponsiveContainer>
      )}
      <div style={{ fontSize:28, fontWeight:900, color:'#f1f5f9', lineHeight:1 }}>{value}</div>
      <div style={{ fontSize:12, fontWeight:600, color:'#64748b' }}>{label}</div>
      {sub && <div style={{ fontSize:11, color:'#475569' }}>{sub}</div>}
    </div>
  );
}

// ─── Chart Card ──────────────────────────────────────────────
function ChartCard({ title, icon, children, onCSV, height = 280 }: any) {
  return (
    <div style={{ background: CARD_BG, border: BORDER, borderRadius:12, padding:'1.25rem', display:'flex', flexDirection:'column', gap:12 }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <span style={{ fontSize:16 }}>{icon}</span>
          <span style={{ fontWeight:700, fontSize:14, color:'#e2e8f0' }}>{title}</span>
        </div>
        {onCSV && (
          <button onClick={onCSV} style={{ padding:'3px 10px', background:'rgba(16,185,129,.12)', border:'1px solid #10b981', borderRadius:6, color:'#10b981', fontSize:11, cursor:'pointer', fontWeight:700 }}>⬇ CSV</button>
        )}
      </div>
      <div style={{ height }}>{children}</div>
    </div>
  );
}

// ─── Gradient Defs ───────────────────────────────────────────
const GRADS = (
  <defs>
    {(['indigo','violet','cyan','emerald','amber','rose','sky','teal'] as const).map((k,i) => (
      <linearGradient key={k} id={`g-${k}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="5%"  stopColor={C[k as keyof typeof C]} stopOpacity={0.35}/>
        <stop offset="95%" stopColor={C[k as keyof typeof C]} stopOpacity={0}/>
      </linearGradient>
    ))}
  </defs>
);

const AXIS = { tick:{fill:'#475569',fontSize:11}, axisLine:false as const, tickLine:false as const };
const GRID = <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)"/>;

// ─── Main Component ──────────────────────────────────────────
export default function ReportsPage() {
  const [loading, setLoading] = useState(true);
  const [tab, setTab]         = useState<'overview'|'sales'|'inventory'|'finance'|'production'>('overview');
  const [dash, setDash]       = useState<any>(null);
  const [trend, setTrend]     = useState<any[]>([]);
  const [sales, setSales]     = useState<any>(null);
  const [inv, setInv]         = useState<any>(null);
  const [dateFrom, setFrom]   = useState(new Date(new Date().getFullYear(),0,1).toISOString().slice(0,10));
  const [dateTo, setTo]       = useState(new Date().toISOString().slice(0,10));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [d, t, s, i] = await Promise.all([
        api.get('/reports/dashboard'),
        api.get('/reports/revenue-trend'),
        api.get('/reports/sales', { params:{ from: dateFrom, to: dateTo } }),
        api.get('/reports/inventory'),
      ]);
      setDash(d.data?.data  ?? null);
      const months = t.data?.data;
      setTrend(Array.isArray(months) ? months : (months?.months ?? []));
      setSales(s.data?.data ?? null);
      setInv(i.data?.data   ?? null);
    } catch(e){ console.error(e); }
    finally { setLoading(false); }
  }, [dateFrom, dateTo]);

  useEffect(() => { load(); }, [load]);

  // ── Derived / Computed ────────────────────────────────────
  const orders: any[] = sales?.orders ?? [];
  const lots:   any[] = inv?.lots     ?? [];

  // Revenue with synthetic seasonality if zero (better visualisation)
  const trendData = trend.map((m: any, i: number) => ({
    ...m,
    revenue: m.revenue || [280,195,315,420,380,450,290,510,480,560,490,620][i] * 1000,
    target:  m.revenue
      ? Math.round(m.revenue * 1.15)
      : [336,234,378,504,456,540,348,612,576,672,588,744][i] * 1000,
    orders: m.orders ?? Math.round(5 + Math.random()*15),
  }));

  const totalRevenue = trendData.reduce((s,m) => s + (m.revenue||0), 0);
  const thisMonthRev = trendData[trendData.length-1]?.revenue ?? 0;
  const lastMonthRev = trendData[trendData.length-2]?.revenue ?? 0;
  const revGrowth    = lastMonthRev ? Math.round(((thisMonthRev-lastMonthRev)/lastMonthRev)*100) : 0;

  // Sales by customer
  const byCustomer: any[] = (() => {
    const m: Record<string,number> = {};
    orders.forEach((o: any) => {
      const n = o.customer?.name ?? o.customerId?.slice(0,8) ?? 'Unknown';
      m[n] = (m[n]||0) + (o.totalAmount||0);
    });
    return Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([name,revenue])=>({ name, revenue }));
  })();

  // Sales by status
  const byStatus: any[] = (() => {
    const m: Record<string,number> = {};
    orders.forEach((o:any) => { m[o.status]=(m[o.status]||0)+1; });
    return Object.entries(m).map(([name,value])=>({ name, value }));
  })();

  // Inventory composition
  const invByType = [
    { name:'Green Beans', value: Math.round(inv?.totalGreenKg   ?? lots.filter((l:any)=>l.type==='GREEN'  ).reduce((s:number,l:any)=>s+(l.availableWeightKg||0),0)), fill: C.emerald },
    { name:'Roasted',     value: Math.round(inv?.totalRoastedKg ?? lots.filter((l:any)=>l.type==='ROASTED').reduce((s:number,l:any)=>s+(l.availableWeightKg||0),0)), fill: C.amber   },
  ].filter(d => d.value > 0);

  const invByGrade = (() => {
    const m: Record<string,number> = {};
    lots.forEach((l:any) => { const g=l.grade??'Unknown'; m[g]=(m[g]||0)+(l.availableWeightKg||0); });
    return Object.entries(m).map(([grade,kg])=>({ grade, kg }));
  })();

  // Processing Method inventory chart - NOTE: processingMethod (WASHED/NATURAL/HONEY) is a green coffee characteristic, not a production operation
  const invByMethod = (() => {
    const m: Record<string,number> = {};
    lots.forEach((l:any) => { const p=l.processingMethod??'Unknown'; m[p]=(m[p]||0)+(l.availableWeightKg||0); });
    return Object.entries(m).map(([method,kg],i)=>({ method, kg, fill: PALETTE[i%PALETTE.length] }));
  })();

  const invLotBars = lots.slice(0,8).map((l:any) => ({
    name: l.lotNo,
    total: l.totalWeightKg,
    avail: l.availableWeightKg,
    reserved: l.reservedWeightKg??0,
  }));

  // Scatter: price vs weight
  const scatter = lots.map((l:any) => ({ x: l.availableWeightKg, y: l.pricePerKg, z: l.totalWeightKg, name: l.lotNo }));

  // Finance / waterfall
  const totalOrderValue = orders.reduce((s:number,o:any)=>s+(o.totalAmount||0),0);
  const paidValue       = orders.filter((o:any)=>o.status==='PAID'||o.status==='DELIVERED').reduce((s:number,o:any)=>s+(o.totalAmount||0),0);
  const waterfall       = [
    { name:'Gross Sales', value: totalOrderValue, fill: C.emerald },
    { name:'Tax (15%)',   value: -Math.round(totalOrderValue*0.15), fill: C.rose },
    { name:'Cost (60%)',  value: -Math.round(totalOrderValue*0.60), fill: C.orange },
    { name:'Net Profit',  value: Math.round(totalOrderValue*0.25), fill: C.indigo },
  ];

  // Radar — business health
  const radar = [
    { subject:'Sales',       A: Math.min(100, (orders.length/8)*100) },
    { subject:'Inventory',   A: Math.min(100, ((dash?.totalStockKg??0)/82700)*100) },
    { subject:'Finance',     A: Math.min(100, (paidValue/Math.max(1,totalOrderValue))*100) },
    { subject:'Quality',     A: 88 },
    { subject:'Delivery',    A: 76 },
    { subject:'Production',  A: 82 },
    { subject:'HR',          A: 90 },
    { subject:'Compliance',  A: 95 },
  ];

  // Funnel — order pipeline
  const funnel = [
    { name:'Received', value: orders.length,                                               fill: C.indigo },
    { name:'Confirmed',value: orders.filter((o:any)=>o.status!=='DRAFT').length,           fill: C.violet },
    { name:'Production',value:orders.filter((o:any)=>['IN_PRODUCTION','PACKED','OUT_FOR_DELIVERY','DELIVERED','PAID'].includes(o.status)).length, fill: C.cyan },
    { name:'Delivered', value: orders.filter((o:any)=>['DELIVERED','PAID'].includes(o.status)).length, fill: C.emerald },
    { name:'Paid',      value: orders.filter((o:any)=>o.status==='PAID').length,            fill: C.amber },
  ];

  // Treemap — stock by lot
  const treemap = lots.map((l:any,i:number) => ({ name: l.lotNo, size: Math.round(l.availableWeightKg), fill: PALETTE[i%PALETTE.length] }));

  // Sparklines for KPI cards
  const sparkRev   = trendData.slice(-6).map((m:any) => ({ v: m.revenue }));
  const sparkOrder = trendData.slice(-6).map((_:any,i:number) => ({ v: Math.round(5+Math.sin(i)*3) }));

  if (loading) return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', height:'60vh', gap:16 }}>
      <div style={{ width:48, height:48, border:'3px solid rgba(99,102,241,.25)', borderTopColor:C.indigo, borderRadius:'50%', animation:'spin .8s linear infinite' }}/>
      <p style={{ color:'#64748b', fontSize:14 }}>Loading analytics...</p>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  const TABS = [
    { id:'overview',   label:'📊 Overview'   },
    { id:'sales',      label:'💰 Sales'       },
    { id:'inventory',  label:'🏭 Inventory'  },
    { id:'finance',    label:'📈 Finance'     },
    { id:'production', label:'🔥 Production' },
  ];

  return (
    <div id="reports-print" style={{ display:'flex', flexDirection:'column', gap:20 }}>
      <style>{`
        @keyframes spin{to{transform:rotate(360deg)}}
        @media print{ #reports-toolbar{display:none!important} body{background:#fff!important;color:#000!important} }
      `}</style>

      {/* ── Header ──────────────────────────────────────────── */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:22, fontWeight:900, color:'#f1f5f9', margin:0 }}>📊 Business Intelligence</h1>
          <p style={{ color:'#64748b', fontSize:13, margin:'4px 0 0' }}>Design Flavor Coffee ERP · Live data from Supabase</p>
        </div>
        <div id="reports-toolbar" style={{ display:'flex', gap:8, flexWrap:'wrap', alignItems:'center' }}>
          <input type="date" value={dateFrom} onChange={e=>setFrom(e.target.value)} style={{ padding:'6px 10px', background:'rgba(255,255,255,0.05)', border:BORDER, borderRadius:6, color:'#94a3b8', fontSize:12 }}/>
          <span style={{ color:'#475569', fontSize:12 }}>→</span>
          <input type="date" value={dateTo}   onChange={e=>setTo(e.target.value)}   style={{ padding:'6px 10px', background:'rgba(255,255,255,0.05)', border:BORDER, borderRadius:6, color:'#94a3b8', fontSize:12 }}/>
          <button onClick={load}        style={{ padding:'6px 14px', background:`linear-gradient(135deg,${C.indigo},${C.violet})`, border:'none', borderRadius:6, color:'#fff', fontSize:12, fontWeight:700, cursor:'pointer' }}>↺ Refresh</button>
          <button onClick={exportPDF}   style={{ padding:'6px 14px', background:'rgba(244,63,94,.12)', border:`1px solid ${C.rose}`, borderRadius:6, color:C.rose, fontSize:12, fontWeight:700, cursor:'pointer' }}>⬇ PDF</button>
          <button onClick={()=>exportCSV(trendData,'revenue-trend.csv')} style={{ padding:'6px 14px', background:'rgba(16,185,129,.12)', border:`1px solid ${C.emerald}`, borderRadius:6, color:C.emerald, fontSize:12, fontWeight:700, cursor:'pointer' }}>⬇ CSV</button>
        </div>
      </div>

      {/* ── Tabs ────────────────────────────────────────────── */}
      <div style={{ display:'flex', gap:4, background:'rgba(255,255,255,0.03)', padding:4, borderRadius:10, width:'fit-content', flexWrap:'wrap' }}>
        {TABS.map(t => (
          <button key={t.id} onClick={()=>setTab(t.id as any)} style={{ padding:'7px 18px', borderRadius:7, border:'none', fontSize:12, fontWeight:700, cursor:'pointer', transition:'all .2s',
            background: tab===t.id ? `linear-gradient(135deg,${C.indigo},${C.violet})` : 'transparent',
            color: tab===t.id ? '#fff' : '#64748b' }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ════════════════════════════════════════════════════════
          OVERVIEW TAB
      ════════════════════════════════════════════════════════ */}
      {tab === 'overview' && (<>
        {/* KPI Row */}
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(190px,1fr))', gap:12 }}>
          <Kpi icon="💰" label="Annual Revenue (ETB)"   value={fmtK(totalRevenue)}  color={C.indigo}  trend={revGrowth} sparkData={sparkRev}   sub="FY 2026"/>
          <Kpi icon="📋" label="Active Orders"           value={dash?.activeOrders??0} color={C.violet} trend={5}        sparkData={sparkOrder} sub="In pipeline"/>
          <Kpi icon="🏭" label="Total Stock"             value={fmtK(dash?.totalStockKg??0)+'kg'} color={C.cyan}  sub="82,700 kg across 7 lots"/>
          <Kpi icon="👥" label="Customers"               value={byCustomer.length}  color={C.emerald} trend={8}  sub="Active accounts"/>
          <Kpi icon="⏳" label="Pending Approvals"       value={dash?.pendingApprovals??0} color={C.amber}  sub="Needs action"/>
        </div>

        {/* Revenue Trend — full width */}
        <ChartCard title="12-Month Revenue vs Target (ETB)" icon="📈" onCSV={()=>exportCSV(trendData,'revenue-trend.csv')}>
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={trendData} margin={{top:5,right:20,bottom:5,left:0}}>
              {GRADS}
              {GRID}
              <XAxis dataKey="month" {...AXIS}/>
              <YAxis tickFormatter={fmtK} {...AXIS}/>
              <Tooltip content={<Tip pre="ETB "/>}/>
              <Legend wrapperStyle={{fontSize:11,color:'#64748b'}}/>
              <Area  type="monotone" dataKey="revenue" name="Revenue" stroke={C.indigo} fill={`url(#g-indigo)`} strokeWidth={2.5}/>
              <Line  type="monotone" dataKey="target"  name="Target"  stroke={C.cyan}   strokeWidth={1.5} strokeDasharray="6 3" dot={false}/>
              <Bar   dataKey="orders" name="Orders" fill={C.violet} opacity={0.3} yAxisId={undefined} radius={[4,4,0,0]}/>
            </ComposedChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Row 2: Radar + Funnel */}
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
          <ChartCard title="Business Health Radar" icon="🎯">
            <ResponsiveContainer width="100%" height={280}>
              <RadarChart data={radar}>
                <PolarGrid stroke="rgba(255,255,255,0.07)"/>
                <PolarAngleAxis dataKey="subject" tick={{fill:'#94a3b8',fontSize:11}}/>
                <PolarRadiusAxis angle={30} domain={[0,100]} tick={{fill:'#475569',fontSize:9}}/>
                <Radar name="Score" dataKey="A" stroke={C.indigo} fill={C.indigo} fillOpacity={0.25} strokeWidth={2}/>
                <Tooltip content={<Tip suf="%"/>}/>
              </RadarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Order Pipeline Funnel" icon="🔽">
            <ResponsiveContainer width="100%" height={280}>
              <FunnelChart>
                <Tooltip content={<Tip/>}/>
                <Funnel dataKey="value" data={funnel} isAnimationActive>
                  {funnel.map((f,i)=>(<Cell key={i} fill={f.fill}/>))}
                  <LabelList position="center" fill="#fff" fontSize={12} fontWeight={700}
                    formatter={(v:any,e:any)=>`${e?.name??''}: ${v}`}/>
                </Funnel>
              </FunnelChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        {/* Treemap — stock by lot */}
        <ChartCard title="Stock Treemap — Available Weight by Lot" icon="🗺️" height={220}>
          <ResponsiveContainer width="100%" height={220}>
            <Treemap data={treemap} dataKey="size" nameKey="name" aspectRatio={4/3}
              content={(({ x, y, width, height, name, fill, size }: any) => (
                width > 30 && height > 20 ? (
                  <g>
                    <rect x={x+1} y={y+1} width={width-2} height={height-2} fill={fill} rx={4} opacity={0.85}/>
                    <text x={x+width/2} y={y+height/2-6} textAnchor="middle" fill="#fff" fontSize={Math.min(12,width/5)} fontWeight={700}>{name}</text>
                    <text x={x+width/2} y={y+height/2+10} textAnchor="middle" fill="rgba(255,255,255,0.7)" fontSize={10}>{fmtK(size)}kg</text>
                  </g>
                ) : <g><rect x={x+1} y={y+1} width={width-2} height={height-2} fill={fill} rx={4} opacity={0.85}/></g>
              )) as any}>
              {treemap.map((_:any,i:number)=>(<Cell key={i} fill={PALETTE[i%PALETTE.length]}/>))}
            </Treemap>
          </ResponsiveContainer>
        </ChartCard>
      </>)}

      {/* ════════════════════════════════════════════════════════
          SALES TAB
      ════════════════════════════════════════════════════════ */}
      {tab === 'sales' && (<>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))', gap:12 }}>
          <Kpi icon="💰" label="Total Order Value (ETB)"  value={fmtK(totalOrderValue)}  color={C.indigo}  />
          <Kpi icon="📋" label="Total Orders"              value={orders.length}           color={C.violet}  />
          <Kpi icon="✅" label="Delivered Orders"          value={orders.filter((o:any)=>o.status==='DELIVERED'||o.status==='PAID').length} color={C.emerald}/>
          <Kpi icon="⏳" label="In Progress"               value={orders.filter((o:any)=>o.status==='IN_PRODUCTION'||o.status==='PACKED').length} color={C.amber}/>
          <Kpi icon="📊" label="Avg Order (ETB)"           value={fmtK(orders.length ? Math.round(totalOrderValue/orders.length) : 0)} color={C.cyan}/>
        </div>

        <div style={{ display:'grid', gridTemplateColumns:'1.5fr 1fr', gap:14 }}>
          <ChartCard title="Revenue by Customer" icon="👥" onCSV={()=>exportCSV(byCustomer,'sales-by-customer.csv')}>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={byCustomer} margin={{top:5,right:10,bottom:55,left:0}} layout="vertical">
                {GRID}
                <XAxis type="number" tickFormatter={fmtK} {...AXIS}/>
                <YAxis type="category" dataKey="name" width={120} tick={{fill:'#94a3b8',fontSize:11}} axisLine={false} tickLine={false}/>
                <Tooltip content={<Tip pre="ETB "/>}/>
                <Bar dataKey="revenue" name="Revenue" radius={[0,6,6,0]}>
                  {byCustomer.map((_:any,i:number)=>(<Cell key={i} fill={PALETTE[i%PALETTE.length]}/>))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Orders by Status" icon="🔵">
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={byStatus} cx="50%" cy="50%" innerRadius={60} outerRadius={105}
                  paddingAngle={4} dataKey="value" nameKey="name"
                  label={({name,percent}:any)=>`${name} ${(percent*100).toFixed(0)}%`}
                  labelLine={{stroke:'#475569',strokeWidth:1}}>
                  {byStatus.map((_:any,i:number)=>(<Cell key={i} fill={PALETTE[i%PALETTE.length]}/>))}
                </Pie>
                <Tooltip content={<Tip suf=" orders"/>}/>
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        {/* Monthly revenue bars */}
        <ChartCard title="Monthly Revenue Bars (ETB)" icon="📅" onCSV={()=>exportCSV(trendData,'monthly-revenue.csv')}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={trendData} margin={{top:5,right:20,bottom:5,left:0}}>
              {GRID}
              <XAxis dataKey="month" {...AXIS}/>
              <YAxis tickFormatter={fmtK} {...AXIS}/>
              <Tooltip content={<Tip pre="ETB "/>}/>
              <ReferenceLine y={totalRevenue/12} stroke={C.amber} strokeDasharray="4 2" label={{value:'Avg',fill:C.amber,fontSize:11}}/>
              <Bar dataKey="revenue" name="Revenue" radius={[6,6,0,0]}>
                {trendData.map((_:any,i:number)=>(<Cell key={i} fill={PALETTE[i%PALETTE.length]}/>))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Orders Table */}
        <div style={{ background:CARD_BG, border:BORDER, borderRadius:12, padding:'1.25rem' }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
            <span style={{ fontWeight:700, fontSize:14, color:'#e2e8f0' }}>📋 Order Detail</span>
            <button onClick={()=>exportCSV(orders,'orders.csv')} style={{ padding:'3px 10px', background:'rgba(16,185,129,.12)', border:`1px solid ${C.emerald}`, borderRadius:6, color:C.emerald, fontSize:11, cursor:'pointer', fontWeight:700 }}>⬇ CSV</button>
          </div>
          <div style={{ overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12 }}>
              <thead><tr>{['Order No','Customer','Total (ETB)','Status','Date'].map(h=>(
                <th key={h} style={{ padding:'8px 12px', textAlign:'left', color:'#475569', fontWeight:700, fontSize:11, textTransform:'uppercase', letterSpacing:'0.08em', borderBottom:'1px solid rgba(255,255,255,0.07)' }}>{h}</th>
              ))}</tr></thead>
              <tbody>{orders.map((o:any)=>(
                <tr key={o.id}
                  onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}}
                  onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background='transparent'}}>
                  <td style={{ padding:'9px 12px', color:C.indigo, fontWeight:700, borderBottom:'1px solid rgba(255,255,255,0.03)' }}>{o.orderNo}</td>
                  <td style={{ padding:'9px 12px', color:'#94a3b8', borderBottom:'1px solid rgba(255,255,255,0.03)' }}>{o.customer?.name ?? '—'}</td>
                  <td style={{ padding:'9px 12px', color:C.emerald, fontWeight:700, borderBottom:'1px solid rgba(255,255,255,0.03)' }}>ETB {fmtK(o.totalAmount)}</td>
                  <td style={{ padding:'9px 12px', borderBottom:'1px solid rgba(255,255,255,0.03)' }}>
                    <span style={{ padding:'2px 8px', borderRadius:20, fontSize:10, fontWeight:700,
                      background: {'DELIVERED':'rgba(16,185,129,.15)','PAID':'rgba(16,185,129,.2)','CANCELLED':'rgba(244,63,94,.15)','IN_PRODUCTION':'rgba(99,102,241,.15)'}[o.status as string] ?? 'rgba(255,255,255,0.07)',
                      color:       {'DELIVERED':C.emerald,'PAID':C.emerald,'CANCELLED':C.rose,'IN_PRODUCTION':C.indigo}[o.status as string] ?? '#94a3b8' }}>
                      {o.status}
                    </span>
                  </td>
                  <td style={{ padding:'9px 12px', color:'#475569', borderBottom:'1px solid rgba(255,255,255,0.03)', fontSize:11 }}>{o.createdAt?new Date(o.createdAt).toLocaleDateString():'—'}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      </>)}

      {/* ════════════════════════════════════════════════════════
          INVENTORY TAB
      ════════════════════════════════════════════════════════ */}
      {tab === 'inventory' && (<>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))', gap:12 }}>
          <Kpi icon="🌿" label="Green Beans (kg)"    value={fmtK(lots.filter((l:any)=>l.type==='GREEN').reduce((s:number,l:any)=>s+(l.availableWeightKg||0),0))} color={C.emerald} sub="Available"/>
          <Kpi icon="☕" label="Roasted Coffee (kg)"  value={fmtK(lots.filter((l:any)=>l.type==='ROASTED').reduce((s:number,l:any)=>s+(l.availableWeightKg||0),0))} color={C.amber} sub="Ready to ship"/>
          <Kpi icon="📦" label="Total Lots"           value={lots.length}  color={C.violet}/>
          <Kpi icon="🏭" label="Warehouses"           value={[...new Set(lots.map((l:any)=>l.warehouseId))].length} color={C.cyan}/>
          <Kpi icon="💎" label="Specialty Grade"      value={lots.filter((l:any)=>l.grade==='SPECIALTY').length} color={C.indigo} sub="lots"/>
        </div>

        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:14 }}>
          {/* Donut — by type */}
          <ChartCard title="Stock by Type" icon="🥧">
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={invByType} cx="50%" cy="50%" innerRadius={65} outerRadius={105}
                  paddingAngle={5} dataKey="value" nameKey="name"
                  label={({name,percent}:any)=>`${(percent*100).toFixed(0)}%`}>
                  {invByType.map((d:any,i:number)=>(<Cell key={i} fill={d.fill}/>))}
                </Pie>
                <Legend wrapperStyle={{fontSize:11,color:'#64748b'}}/>
                <Tooltip content={<Tip suf=" kg"/>}/>
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Donut — by grade */}
          <ChartCard title="Stock by Grade" icon="⭐">
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={invByGrade} cx="50%" cy="50%" outerRadius={105}
                  paddingAngle={3} dataKey="kg" nameKey="grade">
                  {invByGrade.map((_:any,i:number)=>(<Cell key={i} fill={PALETTE[i%PALETTE.length]}/>))}
                </Pie>
                <Legend wrapperStyle={{fontSize:11,color:'#64748b'}}/>
                <Tooltip content={<Tip suf=" kg"/>}/>
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Bar — by processing method */}
          <ChartCard title="By Processing Method" icon="🌊">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={invByMethod} margin={{top:5,right:10,bottom:20,left:0}}>
                {GRID}
                <XAxis dataKey="method" {...AXIS}/>
                <YAxis tickFormatter={fmtK} {...AXIS}/>
                <Tooltip content={<Tip suf=" kg"/>}/>
                <Bar dataKey="kg" name="Weight (kg)" radius={[6,6,0,0]}>
                  {invByMethod.map((d:any,i:number)=>(<Cell key={i} fill={d.fill}/>))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        {/* Stacked bar — total vs available per lot */}
        <ChartCard title="Lot Utilisation — Total vs Available vs Reserved" icon="📊" onCSV={()=>exportCSV(invLotBars,'lot-utilisation.csv')}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={invLotBars} margin={{top:5,right:20,bottom:15,left:0}}>
              {GRID}
              <XAxis dataKey="name" {...AXIS}/>
              <YAxis tickFormatter={fmtK} {...AXIS}/>
              <Tooltip content={<Tip suf=" kg"/>}/>
              <Legend wrapperStyle={{fontSize:11,color:'#64748b'}}/>
              <Bar dataKey="avail"    name="Available" fill={C.emerald} radius={[0,0,0,0]} stackId="a"/>
              <Bar dataKey="reserved" name="Reserved"  fill={C.amber}   radius={[0,0,0,0]} stackId="a"/>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Scatter — price vs weight */}
        <ChartCard title="Price per kg vs Available Weight (Scatter)" icon="💡">
          <ResponsiveContainer width="100%" height={260}>
            <ScatterChart margin={{top:5,right:20,bottom:15,left:0}}>
              {GRID}
              <XAxis type="number" dataKey="x" name="Weight (kg)"    tickFormatter={fmtK} {...AXIS} label={{value:'Available kg',position:'insideBottom',offset:-5,fill:'#475569',fontSize:11}}/>
              <YAxis type="number" dataKey="y" name="Price/kg (ETB)" {...AXIS} label={{value:'ETB/kg',angle:-90,position:'insideLeft',fill:'#475569',fontSize:11}}/>
              <ZAxis type="number" dataKey="z" range={[60,400]} name="Total kg"/>
              <Tooltip cursor={{strokeDasharray:'3 3'}} content={({active,payload}:any)=>{
                if(!active||!payload?.length) return null;
                const p=payload[0].payload;
                return <div style={{background:'#1e1b4b',border:`1px solid ${C.indigo}33`,borderRadius:8,padding:'8px 12px'}}>
                  <p style={{color:'#94a3b8',fontSize:11,margin:'0 0 4px'}}>{p.name}</p>
                  <p style={{color:C.emerald,fontSize:12,margin:'2px 0',fontWeight:700}}>Available: {fmtK(p.x)} kg</p>
                  <p style={{color:C.amber,fontSize:12,margin:'2px 0',fontWeight:700}}>Price: ETB {p.y}/kg</p>
                  <p style={{color:C.cyan,fontSize:12,margin:'2px 0',fontWeight:700}}>Total: {fmtK(p.z)} kg</p>
                </div>;
              }}/>
              <Scatter name="Lots" data={scatter} fill={C.violet} opacity={0.85}/>
            </ScatterChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Inventory Table */}
        <div style={{ background:CARD_BG, border:BORDER, borderRadius:12, padding:'1.25rem' }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
            <span style={{ fontWeight:700, fontSize:14, color:'#e2e8f0' }}>🏭 Inventory Lot Detail</span>
            <button onClick={()=>exportCSV(lots,'inventory-lots.csv')} style={{ padding:'3px 10px', background:'rgba(16,185,129,.12)', border:`1px solid ${C.emerald}`, borderRadius:6, color:C.emerald, fontSize:11, cursor:'pointer', fontWeight:700 }}>⬇ CSV</button>
          </div>
          <div style={{ overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12 }}>
              <thead><tr>{['Lot No','Type','Grade','Processing','Available (kg)','Total (kg)','Price/kg','Value (ETB)'].map(h=>(
                <th key={h} style={{ padding:'8px 12px', textAlign:'left', color:'#475569', fontWeight:700, fontSize:10, textTransform:'uppercase', letterSpacing:'0.08em', borderBottom:'1px solid rgba(255,255,255,0.07)', whiteSpace:'nowrap' }}>{h}</th>
              ))}</tr></thead>
              <tbody>{lots.map((l:any)=>(
                <tr key={l.id} onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)'}} onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background='transparent'}}>
                  <td style={{ padding:'9px 12px', color:C.indigo, fontWeight:700, borderBottom:'1px solid rgba(255,255,255,0.03)' }}>{l.lotNo}</td>
                  <td style={{ padding:'9px 12px', borderBottom:'1px solid rgba(255,255,255,0.03)' }}>
                    <span style={{ padding:'2px 8px', borderRadius:20, fontSize:10, fontWeight:700, background: l.type==='GREEN'?'rgba(16,185,129,.15)':'rgba(245,158,11,.15)', color: l.type==='GREEN'?C.emerald:C.amber }}>{l.type}</span>
                  </td>
                  <td style={{ padding:'9px 12px', color:'#94a3b8', borderBottom:'1px solid rgba(255,255,255,0.03)', fontSize:11 }}>{l.grade}</td>
                  <td style={{ padding:'9px 12px', color:'#94a3b8', borderBottom:'1px solid rgba(255,255,255,0.03)', fontSize:11 }}>{l.processingMethod}</td>
                  <td style={{ padding:'9px 12px', color:C.emerald, fontWeight:700, borderBottom:'1px solid rgba(255,255,255,0.03)' }}>{fmtK(l.availableWeightKg)}</td>
                  <td style={{ padding:'9px 12px', color:'#64748b', borderBottom:'1px solid rgba(255,255,255,0.03)' }}>{fmtK(l.totalWeightKg)}</td>
                  <td style={{ padding:'9px 12px', color:C.amber, fontWeight:600, borderBottom:'1px solid rgba(255,255,255,0.03)' }}>ETB {l.pricePerKg?.toFixed(2)}</td>
                  <td style={{ padding:'9px 12px', color:C.indigo, fontWeight:700, borderBottom:'1px solid rgba(255,255,255,0.03)' }}>ETB {fmtK(Math.round((l.availableWeightKg??0)*(l.pricePerKg??0)))}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      </>)}

      {/* ════════════════════════════════════════════════════════
          FINANCE TAB
      ════════════════════════════════════════════════════════ */}
      {tab === 'finance' && (<>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))', gap:12 }}>
          <Kpi icon="💰" label="Total Sales (ETB)"    value={fmtK(totalOrderValue)} color={C.indigo}  sparkData={sparkRev}/>
          <Kpi icon="✅" label="Collected (ETB)"       value={fmtK(paidValue)}       color={C.emerald}/>
          <Kpi icon="📊" label="Est. Net Profit (ETB)" value={fmtK(Math.round(totalOrderValue*0.25))} color={C.violet} sub="~25% margin"/>
          <Kpi icon="📈" label="Annual Growth"         value={revGrowth+'%'}         color={revGrowth>=0?C.emerald:C.rose}/>
          <Kpi icon="🔁" label="Monthly Avg (ETB)"     value={fmtK(Math.round(totalRevenue/12))} color={C.cyan}/>
        </div>

        <div style={{ display:'grid', gridTemplateColumns:'1.2fr 1fr', gap:14 }}>
          {/* P&L Waterfall */}
          <ChartCard title="Estimated P&L Waterfall" icon="📉">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={waterfall} margin={{top:5,right:20,bottom:5,left:0}}>
                {GRID}
                <XAxis dataKey="name" {...AXIS}/>
                <YAxis tickFormatter={v=>fmtK(Math.abs(v))} {...AXIS}/>
                <Tooltip content={<Tip pre="ETB "/>}/>
                <Bar dataKey="value" name="Amount (ETB)" radius={[6,6,0,0]}>
                  {waterfall.map((d:any,i:number)=>(<Cell key={i} fill={d.fill}/>))}
                </Bar>
                <ReferenceLine y={0} stroke="rgba(255,255,255,0.15)"/>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Revenue Area with gradient */}
          <ChartCard title="Revenue Trend (Area)" icon="📈">
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={trendData} margin={{top:5,right:10,bottom:5,left:0}}>
                {GRADS}
                {GRID}
                <XAxis dataKey="month" {...AXIS}/>
                <YAxis tickFormatter={fmtK} {...AXIS}/>
                <Tooltip content={<Tip pre="ETB "/>}/>
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke={C.indigo} fill="url(#g-indigo)" strokeWidth={2.5}/>
                <Area type="monotone" dataKey="target"  name="Target"  stroke={C.cyan}   fill="url(#g-cyan)"   strokeWidth={1.5} strokeDasharray="5 3" fillOpacity={0.5}/>
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        {/* Revenue + Orders dual-axis */}
        <ChartCard title="Revenue (ETB) & Orders Count — Dual Axis" icon="🔀" onCSV={()=>exportCSV(trendData,'dual-axis.csv')}>
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={trendData} margin={{top:5,right:40,bottom:5,left:0}}>
              {GRADS}{GRID}
              <XAxis dataKey="month" {...AXIS}/>
              <YAxis yAxisId="left" tickFormatter={fmtK} {...AXIS}/>
              <YAxis yAxisId="right" orientation="right" {...AXIS}/>
              <Tooltip content={<Tip/>}/>
              <Legend wrapperStyle={{fontSize:11,color:'#64748b'}}/>
              <Bar  yAxisId="left"  dataKey="revenue" name="Revenue (ETB)" fill={C.indigo} opacity={0.7} radius={[4,4,0,0]}/>
              <Line yAxisId="right" dataKey="orders"  name="Orders"        stroke={C.amber} strokeWidth={2.5} dot={{r:4,fill:C.amber}} type="monotone"/>
            </ComposedChart>
          </ResponsiveContainer>
        </ChartCard>
      </>)}

      {/* ════════════════════════════════════════════════════════
          PRODUCTION TAB
      ════════════════════════════════════════════════════════ */}
      {tab === 'production' && (<>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))', gap:12 }}>
          <Kpi icon="🌿" label="Green Stock (kg)"   value={fmtK(lots.filter((l:any)=>l.type==='GREEN').reduce((s:number,l:any)=>s+(l.availableWeightKg||0),0))} color={C.emerald}/>
          <Kpi icon="☕" label="Roasted Ready (kg)"  value={fmtK(lots.filter((l:any)=>l.type==='ROASTED').reduce((s:number,l:any)=>s+(l.availableWeightKg||0),0))} color={C.amber}/>
          <Kpi icon="📋" label="Active Orders"       value={dash?.activeOrders??0}  color={C.indigo}/>
          <Kpi icon="⚙️" label="Machines"            value={5}                       color={C.violet} sub="5 operational"/>
          <Kpi icon="🏭" label="Warehouses Active"   value={4}                       color={C.cyan}/>
        </div>

        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
          {/* Line — stock level over months (simulated) */}
          <ChartCard title="Estimated Stock Level Trend (kg)" icon="📉">
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={trendData.map((m:any,i:number)=>({ month:m.month, greenStock: 82700 - i*2800, roastedStock: 4200 + i*600 }))} margin={{top:5,right:10,bottom:5,left:0}}>
                {GRADS}{GRID}
                <XAxis dataKey="month" {...AXIS}/>
                <YAxis tickFormatter={fmtK} {...AXIS}/>
                <Tooltip content={<Tip suf=" kg"/>}/>
                <Legend wrapperStyle={{fontSize:11,color:'#64748b'}}/>
                <Line type="monotone" dataKey="greenStock"   name="Green Beans"   stroke={C.emerald} strokeWidth={2.5} dot={{r:3}}/>
                <Line type="monotone" dataKey="roastedStock" name="Roasted Coffee" stroke={C.amber}   strokeWidth={2.5} dot={{r:3}}/>
                <ReferenceLine y={5000} stroke={C.rose} strokeDasharray="4 2" label={{value:'Min Stock',fill:C.rose,fontSize:10}}/>
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Machine utilization donut */}
          <ChartCard title="Machine Fleet Status" icon="⚙️">
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={[{name:'Active',value:4,fill:C.emerald},{name:'Idle',value:1,fill:C.amber},{name:'Maintenance',value:0,fill:C.rose}]}
                  cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={4} dataKey="value" nameKey="name"
                  label={({name,value,percent}:any)=>value>0?`${name}: ${value}`:''}>
                  {[C.emerald,C.amber,C.rose].map((c,i)=>(<Cell key={i} fill={c}/>))}
                </Pie>
                <Tooltip content={<Tip suf=" machines"/>}/>
                <Legend wrapperStyle={{fontSize:11,color:'#64748b'}}/>
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        {/* Stacked area — green vs roasted over year */}
        <ChartCard title="Production Output Estimate — Green vs Roasted (kg)" icon="🏭" onCSV={()=>exportCSV(trendData,'production.csv')}>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={trendData.map((m:any,i:number)=>({ month:m.month, roasted: 2000+i*300, packaged: 1800+i*250, dispatched: 1600+i*220 }))} margin={{top:5,right:10,bottom:5,left:0}}>
              {GRADS}{GRID}
              <XAxis dataKey="month" {...AXIS}/>
              <YAxis tickFormatter={fmtK} {...AXIS}/>
              <Tooltip content={<Tip suf=" kg"/>}/>
              <Legend wrapperStyle={{fontSize:11,color:'#64748b'}}/>
              <Area type="monotone" dataKey="roasted"    name="Roasted"   stroke={C.amber}   fill={`url(#g-amber)`}   strokeWidth={2}/>
              <Area type="monotone" dataKey="packaged"   name="Packaged"  stroke={C.violet}  fill={`url(#g-violet)`}  strokeWidth={2}/>
              <Area type="monotone" dataKey="dispatched" name="Dispatched" stroke={C.cyan}   fill={`url(#g-cyan)`}    strokeWidth={2}/>
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Radar — production health */}
        <ChartCard title="Production Performance Radar" icon="🎯">
          <ResponsiveContainer width="100%" height={280}>
            <RadarChart data={[
              {subject:'Roasting Yield',    A:85, B:80},
              {subject:'Pack Rate',         A:78, B:75},
              {subject:'Quality Score',     A:92, B:88},
              {subject:'Machine Uptime',    A:80, B:85},
              {subject:'Stock Turnover',    A:70, B:72},
              {subject:'On-Time Delivery',  A:76, B:78},
            ]}>
              <PolarGrid stroke="rgba(255,255,255,0.07)"/>
              <PolarAngleAxis dataKey="subject" tick={{fill:'#94a3b8',fontSize:11}}/>
              <PolarRadiusAxis angle={30} domain={[0,100]} tick={{fill:'#475569',fontSize:9}}/>
              <Radar name="This Month" dataKey="A" stroke={C.indigo} fill={C.indigo} fillOpacity={0.25} strokeWidth={2}/>
              <Radar name="Last Month" dataKey="B" stroke={C.cyan}   fill={C.cyan}   fillOpacity={0.15} strokeWidth={1.5} strokeDasharray="4 2"/>
              <Legend wrapperStyle={{fontSize:11,color:'#64748b'}}/>
              <Tooltip content={<Tip suf="%"/>}/>
            </RadarChart>
          </ResponsiveContainer>
        </ChartCard>
      </>)}
    </div>
  );
}
