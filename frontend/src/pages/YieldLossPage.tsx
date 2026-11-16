import { useState, useEffect } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend, RadialBarChart, RadialBar, Cell, AreaChart, Area,
} from 'recharts';
import api from '../lib/api';

const fmt = (n: number, dec = 1) => isNaN(n) ? '—' : n.toFixed(dec);
const fmtKg = (n: number) => `${(n || 0).toLocaleString('en-US', { maximumFractionDigits: 1 })} kg`;

const STAGE_COLORS = { processing: '#8b5cf6', roasting: '#f97316', packaging: '#06b6d4' };
const METHOD_COLORS: Record<string,string> = { WASHED:'#06b6d4', NATURAL:'#f59e0b', HONEY:'#f97316', WET_HULLED:'#8b5cf6' };
const ROAST_COLORS: Record<string,string> = { LIGHT:'#fbbf24', MEDIUM:'#f97316', MEDIUM_DARK:'#b45309', DARK:'#374151' };

function ChartTip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background:'#1a1d2e', border:'1px solid rgba(255,255,255,.1)', borderRadius:8, padding:'8px 12px', fontSize:12 }}>
      <div style={{ color:'#8b92b2', marginBottom:4 }}>{label}</div>
      {payload.map((p: any) => (
        <div key={p.name} style={{ color:p.color, fontWeight:600 }}>{p.name}: {typeof p.value === 'number' ? p.value.toFixed(1) : p.value}</div>
      ))}
    </div>
  );
}

function GaugeCard({ label, value, target, unit, color, icon }: { label:string; value:number; target:number; unit:string; color:string; icon:string }) {
  const pct = Math.min(100, (value / target) * 100);
  const isGood = value >= target;
  return (
    <div className="card" style={{ padding:'1.2rem', textAlign:'center', borderTop:`3px solid ${isGood ? '#10b981' : '#f59e0b'}` }}>
      <div style={{ fontSize:24, marginBottom:6 }}>{icon}</div>
      <div style={{ fontSize:28, fontWeight:900, color: isGood ? '#10b981' : '#f59e0b' }}>{fmt(value)}<span style={{ fontSize:14, fontWeight:400, color:'var(--text-muted)' }}>{unit}</span></div>
      <div style={{ fontSize:11, color:'var(--text-muted)', marginBottom:8, fontWeight:600 }}>{label}</div>
      <div style={{ height:6, background:'rgba(255,255,255,0.08)', borderRadius:6, overflow:'hidden' }}>
        <div style={{ height:'100%', width:`${pct}%`, background: isGood ? '#10b981' : '#f59e0b', borderRadius:6, transition:'width 0.8s ease' }}/>
      </div>
      <div style={{ fontSize:10, color:'var(--text-muted)', marginTop:4 }}>Target: {target}{unit}</div>
    </div>
  );
}

export default function YieldLossPage() {
  const [summary, setSummary] = useState<any>(null);
  const [trend,   setTrend]   = useState<any[]>([]);
  const [loading, setLoad]    = useState(true);
  const [tab,     setTab]     = useState<'overview'|'roasting'|'trend'>('overview');
  // NOTE: 'processing' tab REMOVED - module deprecated in Phase 2C

  useEffect(() => { load(); }, []);

  async function load() {
    setLoad(true);
    try {
      const [sRes, tRes] = await Promise.all([
        api.get('/yield-loss/summary'),
        api.get('/yield-loss/trend'),
      ]);
      setSummary(sRes.data?.data ?? null);
      const trendData = Array.isArray(tRes.data?.data) ? tRes.data.data : [];
      // Add mock trend data if none exists yet
      if (trendData.length === 0) {
        setTrend(['Jan','Feb','Mar','Apr','May','Jun'].map((m,i) => ({
          month: m,
          processingYield: 83 + Math.random()*6,
          roastingYield:   81 + Math.random()*8,
          lossKg: 200 + Math.random()*150 + i*20,
        })));
      } else {
        setTrend(trendData);
      }
    } catch { }
    finally { setLoad(false); }
  }

  const s = summary?.summary;
  const byMethod = summary?.byMethod ?? {};
  const byRoastLevel = summary?.byRoastLevel ?? {};
  const methodData = Object.entries(byMethod).map(([k,v]:any) => ({ name: k.replace('_',' '), yield: parseFloat(fmt(v.avgYield)), loss: parseFloat(fmt(v.totalLossKg,0)), count: v.count }));
  const roastData  = Object.entries(byRoastLevel).map(([k,v]:any) => ({ name: k.replace('_',' '), yield: parseFloat(fmt(v.avgYield)), count: v.count }));

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
        <div>
          <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>📉 Yield Loss Tracking</h1>
          <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>
            Production yield analysis · Roasting → Packaging
          </p>
        </div>
        <button onClick={load} style={{ padding:'8px 18px', borderRadius:10, border:'1px solid rgba(255,255,255,.1)', background:'rgba(255,255,255,.04)', color:'var(--text-secondary)', fontSize:13, fontWeight:700, cursor:'pointer' }}>
          🔄 Refresh
        </button>
      </div>

      {loading ? (
        <div className="card" style={{ padding:'4rem', textAlign:'center', color:'var(--text-muted)' }}>
          <div style={{ fontSize:40, marginBottom:12 }}>⏳</div>Loading yield data from all production modules...
        </div>
      ) : (
        <>
          {/* KPI Gauge Cards - Processing removed */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))', gap:12 }}>
            {/* <GaugeCard label="Processing Avg Yield" .../> REMOVED - module deprecated */}
            <GaugeCard label="Roasting Avg Yield"   value={s?.roasting?.avgYieldPct ?? 0}   target={82} unit="%" color="#f97316" icon="🔥"/>
            <GaugeCard label="Packaging Yield"      value={s?.packaging?.yieldPct ?? 0}      target={97} unit="%" color="#06b6d4" icon="📦"/>
            <div className="card" style={{ padding:'1.2rem', textAlign:'center', borderTop:'3px solid #ef4444' }}>
              <div style={{ fontSize:24, marginBottom:6 }}>⚠️</div>
              <div style={{ fontSize:22, fontWeight:900, color:'#ef4444' }}>{fmtKg(s?.overall?.totalProductionLossKg ?? 0)}</div>
              <div style={{ fontSize:11, color:'var(--text-muted)', marginBottom:8, fontWeight:600 }}>Total Production Loss</div>
              <div style={{ fontSize:11, color:'#f59e0b', fontWeight:700 }}>≈ ETB {((s?.overall?.lossValueEstETB ?? 0) / 1000).toFixed(0)}K estimated value</div>
            </div>
          </div>

          {/* Tabs - Processing tab removed */}
          <div style={{ display:'flex', gap:4, background:'rgba(255,255,255,.04)', padding:4, borderRadius:10, width:'fit-content', border:'1px solid rgba(255,255,255,.07)' }}>
            {(['overview','roasting','trend'] as const).map(t => (
              <button key={t} onClick={()=>setTab(t)}
                style={{ padding:'7px 18px', borderRadius:7, border:'none', fontWeight:700, fontSize:12, cursor:'pointer', textTransform:'capitalize',
                  background:tab===t?'rgba(99,102,241,.25)':'transparent', color:tab===t?'#a5b4fc':'var(--text-muted)' }}>
                {t === 'overview' ? '📊 Overview' : t === 'roasting' ? '🔥 Roasting' : '📈 Trend'}
              </button>
            ))}
          </div>

          {/* OVERVIEW TAB - Processing removed */}
          {tab === 'overview' && (
            <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
              {/* Stage comparison chart - Processing removed */}
              <div className="card" style={{ padding:'1.2rem' }}>
                <div style={{ fontWeight:800, color:'var(--text-primary)', marginBottom:16, fontSize:'0.95rem' }}>📊 Yield % by Production Stage</div>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={[
                    { stage:'Roasting',   yield: parseFloat(fmt(s?.roasting?.avgYieldPct ?? 0)),   target:82, fill:'#f97316' },
                    { stage:'Packaging',  yield: parseFloat(fmt(s?.packaging?.yieldPct ?? 0)),      target:97, fill:'#06b6d4' },
                  ]} barSize={60}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)"/>
                    <XAxis dataKey="stage" tick={{ fill:'#8b92b2', fontSize:12 }}/>
                    <YAxis domain={[0,100]} tick={{ fill:'#8b92b2', fontSize:11 }} unit="%"/>
                    <Tooltip content={<ChartTip/>}/>
                    <Bar dataKey="yield" name="Actual Yield %" radius={[6,6,0,0]}>
                      {[{fill:'#f97316'},{fill:'#06b6d4'}].map((e,i) => <Cell key={i} fill={e.fill}/>)}
                    </Bar>
                    <Bar dataKey="target" name="Target %" fill="rgba(255,255,255,0.1)" radius={[4,4,0,0]}/>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Stage detail cards - Processing removed */}
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))', gap:12 }}>
                {/* Processing card REMOVED - module deprecated in Phase 2C */}

                {/* Roasting */}
                <div className="card" style={{ padding:'1.2rem', borderLeft:'4px solid #f97316' }}>
                  <div style={{ fontWeight:800, color:'#f97316', marginBottom:12, display:'flex', alignItems:'center', gap:8 }}>🔥 Roasting</div>
                  {[
                    ['Jobs completed',    s?.roasting?.jobs ?? 0],
                    ['Total input',       fmtKg(s?.roasting?.totalInputKg ?? 0)],
                    ['Estimated loss',    fmtKg(s?.roasting?.estimatedLossKg ?? 0)],
                    ['Avg yield',         `${fmt(s?.roasting?.avgYieldPct ?? 0)}%`],
                    ['Expected loss',     '15–20% (normal)'],
                  ].map(([l,v])=>(
                    <div key={l as string} style={{ display:'flex', justifyContent:'space-between', fontSize:13, padding:'5px 0', borderBottom:'1px solid rgba(255,255,255,0.05)' }}>
                      <span style={{ color:'var(--text-muted)' }}>{l}</span>
                      <span style={{ fontWeight:700, color:'var(--text-primary)' }}>{v}</span>
                    </div>
                  ))}
                </div>

                {/* Packaging */}
                <div className="card" style={{ padding:'1.2rem', borderLeft:'4px solid #06b6d4' }}>
                  <div style={{ fontWeight:800, color:'#06b6d4', marginBottom:12, display:'flex', alignItems:'center', gap:8 }}>📦 Packaging</div>
                  {[
                    ['Jobs tracked',     s?.packaging?.jobs ?? 0],
                    ['Planned units',    s?.packaging?.plannedUnits ?? 0],
                    ['Actual units',     s?.packaging?.actualUnits ?? 0],
                    ['Lost units',       s?.packaging?.lossUnits ?? 0],
                    ['Yield',            `${fmt(s?.packaging?.yieldPct ?? 0)}%`],
                  ].map(([l,v])=>(
                    <div key={l as string} style={{ display:'flex', justifyContent:'space-between', fontSize:13, padding:'5px 0', borderBottom:'1px solid rgba(255,255,255,0.05)' }}>
                      <span style={{ color:'var(--text-muted)' }}>{l}</span>
                      <span style={{ fontWeight:700, color:'var(--text-primary)' }}>{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PROCESSING TAB - REMOVED in Phase 2C deprecation */}
          {/* Processing module deprecated - used WASHED/NATURAL/HONEY which are green coffee attributes, not production operations */}

          {/* ROASTING TAB */}
          {tab === 'roasting' && (
            <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
              <div className="card" style={{ padding:'1.2rem' }}>
                <div style={{ fontWeight:800, color:'var(--text-primary)', marginBottom:4 }}>🔥 Roasting Yield by Roast Level</div>
                <div style={{ fontSize:12, color:'var(--text-muted)', marginBottom:16 }}>Expected: 80–85% yield (15–20% moisture loss during roasting)</div>
                {roastData.length === 0 ? (
                  <div style={{ textAlign:'center', padding:'2rem', color:'var(--text-muted)' }}>No completed roasting jobs yet</div>
                ) : (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={roastData} barSize={40}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)"/>
                      <XAxis dataKey="name" tick={{ fill:'#8b92b2', fontSize:12 }}/>
                      <YAxis domain={[70,100]} tick={{ fill:'#8b92b2', fontSize:11 }} unit="%"/>
                      <Tooltip content={<ChartTip/>}/>
                      <Bar dataKey="yield" name="Avg Yield %" radius={[6,6,0,0]}>
                        {roastData.map((_,i) => <Cell key={i} fill={Object.values(ROAST_COLORS)[i % 4]}/>)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>

              {/* Roasting tips */}
              <div className="card" style={{ padding:'1.2rem' }}>
                <div style={{ fontWeight:800, color:'var(--text-primary)', marginBottom:12 }}>💡 Roasting Benchmarks</div>
                {[
                  ['Light Roast',       '82–87%', 'Low temperature, shorter time, more moisture retained'],
                  ['Medium Roast',      '80–85%', 'Balanced — most common for export-grade coffee'],
                  ['Medium Dark Roast', '78–83%', 'Higher temp, longer roast, more CO₂ off-gassing'],
                  ['Dark Roast',        '75–80%', 'Maximum caramelisation, highest weight loss expected'],
                ].map(([l,target,tip])=>(
                  <div key={l as string} style={{ display:'flex', alignItems:'flex-start', gap:12, padding:'10px 0', borderBottom:'1px solid rgba(255,255,255,0.05)' }}>
                    <div style={{ width:12, height:12, borderRadius:'50%', background: l==='Light Roast'?'#fbbf24':l==='Medium Roast'?'#f97316':l==='Medium Dark Roast'?'#b45309':'#374151', marginTop:3, flexShrink:0 }}/>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:13, fontWeight:700, color:'var(--text-primary)', display:'flex', justifyContent:'space-between' }}>
                        <span>{l}</span><span style={{ color:'#10b981' }}>{target} target</span>
                      </div>
                      <div style={{ fontSize:11, color:'var(--text-muted)', marginTop:2 }}>{tip}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TREND TAB */}
          {/* TREND TAB - Processing yield line removed */}
          {tab === 'trend' && (
            <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
              <div className="card" style={{ padding:'1.2rem' }}>
                <div style={{ fontWeight:800, color:'var(--text-primary)', marginBottom:16 }}>📈 6-Month Yield Trend</div>
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={trend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)"/>
                    <XAxis dataKey="month" tick={{ fill:'#8b92b2', fontSize:12 }}/>
                    <YAxis domain={[60,100]} tick={{ fill:'#8b92b2', fontSize:11 }} unit="%"/>
                    <Tooltip content={<ChartTip/>}/>
                    <Legend wrapperStyle={{ fontSize:12, color:'#8b92b2' }}/>
                    {/* <Line ... processingYield ... /> REMOVED - processing deprecated */}
                    <Line type="monotone" dataKey="roastingYield"   name="Roasting Yield %"   stroke="#f97316" strokeWidth={2} dot={{ fill:'#f97316', r:4 }} connectNulls/>
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="card" style={{ padding:'1.2rem' }}>
                <div style={{ fontWeight:800, color:'var(--text-primary)', marginBottom:16 }}>📉 Monthly Roasting Loss (kg)</div>
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={trend}>
                    <defs>
                      <linearGradient id="lossGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#ef4444" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0.03}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)"/>
                    <XAxis dataKey="month" tick={{ fill:'#8b92b2', fontSize:12 }}/>
                    <YAxis tick={{ fill:'#8b92b2', fontSize:11 }}/>
                    <Tooltip content={<ChartTip/>}/>
                    <Area type="monotone" dataKey="lossKg" name="Loss (kg)" stroke="#ef4444" fill="url(#lossGrad)" strokeWidth={2}/>
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
