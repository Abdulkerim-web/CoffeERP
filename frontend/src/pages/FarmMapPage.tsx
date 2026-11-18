import { useState, useEffect } from 'react';
import api from '../lib/api';

interface Origin { id:string; name:string; lat:number; lng:number; altitude:number; region:string; totalActiveLots:number; roastingJobs:number; stockKg:number; avgYield:number; inventoryLots?:any[]; }

// Ethiopian coffee regions with GPS
const ORIGINS_GPS: Record<string, { lat:number; lng:number; altitude:number; region:string; certifications:string[] }> = {
  'Yirgacheffe': { lat:6.165,  lng:38.202, altitude:1800, region:'SNNPR',   certifications:['Organic','Fair Trade'] },
  'Sidama':      { lat:6.767,  lng:38.419, altitude:1700, region:'Sidama',  certifications:['Organic'] },
  'Guji':        { lat:5.986,  lng:38.561, altitude:1900, region:'Oromia',  certifications:['Rainforest Alliance'] },
  'Jimma':       { lat:7.674,  lng:36.834, altitude:1600, region:'Oromia',  certifications:['UTZ'] },
  'Harrar':      { lat:9.312,  lng:42.118, altitude:1900, region:'Harari',  certifications:['Organic'] },
  'Bench Maji':  { lat:6.634,  lng:35.550, altitude:1500, region:'SNNPR',   certifications:[] },
  'Kaffa':       { lat:7.300,  lng:36.100, altitude:1700, region:'SNNPR',   certifications:['Organic','Biodynamic'] },
  'Limu':        { lat:7.900,  lng:36.700, altitude:1600, region:'Oromia',  certifications:['Fair Trade'] },
  'Bebeka':      { lat:6.330,  lng:35.680, altitude:1200, region:'SNNPR',   certifications:[] },
  'Tepi':        { lat:7.200,  lng:35.420, altitude:1300, region:'SNNPR',   certifications:['Organic'] },
};

// Ethiopia bounding box: lat 3.5-15, lng 33-48
const LAT_MIN=3.5, LAT_MAX=15, LNG_MIN=33, LNG_MAX=48;
const SVG_W=560, SVG_H=460;

function toSvg(lat:number, lng:number):[number,number] {
  const x = ((lng-LNG_MIN)/(LNG_MAX-LNG_MIN))*SVG_W;
  const y = ((LAT_MAX-lat)/(LAT_MAX-LAT_MIN))*SVG_H;
  return [x, y];
}

// Simplified Ethiopia border polygon points (SVG coordinates)
const ETHIOPIA_BORDER = [
  [33,10],[35,8],[35,5],[37,4],[38,4.5],[40,4],[41,4.5],[42,5],[43,5.5],[44,5],[45,4.5],[47,4],[47.5,8],[47,10],[46,11],[45,12],[44,13],[43,14.5],[42,15],[41,15],[40,14],[39,15],[38,14.5],[37,14],[36,14.5],[35,14],[34,13],[33,12],[33,10]
].map(([lng,lat]) => toSvg(lat, lng).join(',')).join(' ');

function StarRating({ value }: { value: number }) {
  return <span>{[1,2,3,4,5].map(n=><span key={n} style={{ color: n<=value?'#f59e0b':'rgba(255,255,255,0.15)' }}>★</span>)}</span>;
}

export default function FarmMapPage() {
  const [origins, setOrigins]       = useState<Origin[]>([]);
  const [stats, setStats]           = useState<any[]>([]);
  const [selected, setSelected]     = useState<Origin|null>(null);
  const [loading, setLoading]       = useState(true);
  const [hoveredId, setHoveredId]   = useState<string|null>(null);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const [farmsRes, statsRes] = await Promise.allSettled([api.get('/farms'), api.get('/farms/stats')]);
      if (farmsRes.status==='fulfilled') {
        const data = farmsRes.value.data?.data ?? farmsRes.value.data ?? [];
        setOrigins(Array.isArray(data) ? data : []);
      }
      if (statsRes.status==='fulfilled') setStats(statsRes.value.data?.data ?? []);
    } catch {/* silent */} finally { setLoading(false); }
  }

  // Merge GPS data into origin objects
  const enriched: Origin[] = origins.map(o => ({
    ...o,
    ...(ORIGINS_GPS[o.name] ?? { lat:8+Math.random()*2, lng:38+Math.random()*3, altitude:1500, region:'Ethiopia', certifications:[] }),
  }));

  // If no API data, show placeholder origins
  const displayOrigins: Origin[] = enriched.length ? enriched : Object.entries(ORIGINS_GPS).map(([name, geo], i) => ({
    id: String(i), name, ...geo, totalActiveLots:0, roastingJobs:0, stockKg:0, avgYield:0,
  }));

  const totalStock = displayOrigins.reduce((s,o)=>s+Number(o.stockKg||0),0);
  const topOrigin  = [...displayOrigins].sort((a,b)=>Number(b.stockKg||0)-Number(a.stockKg||0))[0];

  if (loading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:400 }}>
      <div style={{ width:40, height:40, border:'3px solid #6366f1', borderTopColor:'transparent', borderRadius:'50%', animation:'spin 0.8s linear infinite' }}/>
    </div>
  );

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:16 }}>

      {/* Header */}
      <div>
        <h1 style={{ margin:0, fontWeight:900, fontSize:'1.5rem' }}>🗺️ Farm & Origin Traceability</h1>
        <div style={{ color:'var(--text-muted)', fontSize:13, marginTop:4 }}>Interactive map of Ethiopian coffee sourcing regions with full lot traceability</div>
      </div>

      {/* Stats bar */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12 }}>
        {[
          { icon:'🌍', label:'Coffee Regions', value:displayOrigins.length },
          { icon:'📦', label:'Total Stock', value:`${(totalStock/1000).toFixed(1)}T` },
          { icon:'🏆', label:'Top Origin', value: topOrigin?.name??'—' },
          { icon:'🔗', label:'Traceability', value:'Farm → Cup' },
        ].map((s,i) => (
          <div key={i} className="card" style={{ padding:'1rem', display:'flex', alignItems:'center', gap:12 }}>
            <span style={{ fontSize:24 }}>{s.icon}</span>
            <div>
              <div style={{ fontSize:11, color:'var(--text-muted)', textTransform:'uppercase', fontWeight:700 }}>{s.label}</div>
              <div style={{ fontWeight:900, fontSize:'1.1rem' }}>{s.value}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Map + Detail */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 320px', gap:16 }}>

        {/* SVG Map */}
        <div className="card" style={{ padding:'1.2rem', background:'#0a0f1e' }}>
          <div style={{ fontWeight:800, marginBottom:12, fontSize:14, color:'#c7d2fe' }}>🗺️ Ethiopian Coffee Regions</div>
          <svg viewBox={`0 0 ${SVG_W} ${SVG_H}`} style={{ width:'100%', height:'auto' }}>
            {/* Background */}
            <rect width={SVG_W} height={SVG_H} fill="#0a0f1e"/>
            {/* Grid lines */}
            {[0.25,0.5,0.75].map(f => <line key={f} x1={0} y1={SVG_H*f} x2={SVG_W} y2={SVG_H*f} stroke="rgba(99,102,241,0.08)" strokeWidth={1}/>)}
            {[0.25,0.5,0.75].map(f => <line key={f+'v'} x1={SVG_W*f} y1={0} x2={SVG_W*f} y2={SVG_H} stroke="rgba(99,102,241,0.08)" strokeWidth={1}/>)}
            {/* Ethiopia border */}
            <polygon points={ETHIOPIA_BORDER} fill="rgba(99,102,241,0.08)" stroke="rgba(99,102,241,0.3)" strokeWidth={1.5}/>
            {/* Country label */}
            <text x={SVG_W/2} y={SVG_H*0.18} textAnchor="middle" fill="rgba(165,180,252,0.3)" fontSize={18} fontWeight="bold">ETHIOPIA</text>
            {/* Origin pins */}
            {displayOrigins.map(o => {
              const [x, y] = toSvg(o.lat||8, o.lng||38);
              const hasStock = Number(o.stockKg||o.totalActiveLots||0) > 0;
              const isSelected = selected?.id===o.id;
              const isHovered  = hoveredId===o.id;
              const r = isSelected ? 16 : isHovered ? 13 : 10;
              return (
                <g key={o.id} onClick={()=>setSelected(isSelected?null:o)} onMouseEnter={()=>setHoveredId(o.id)} onMouseLeave={()=>setHoveredId(null)} style={{ cursor:'pointer' }}>
                  {/* Pulse ring for active stock */}
                  {hasStock && <circle cx={x} cy={y} r={r+8} fill="none" stroke="#10b981" strokeWidth={1} opacity={0.4} style={{ animation:'pulse 2s infinite' }}/>}
                  {/* Pin circle */}
                  <circle cx={x} cy={y} r={r} fill={isSelected?'#6366f1':hasStock?'#10b981':'#374151'} stroke={isSelected?'#c7d2fe':'rgba(255,255,255,0.3)'} strokeWidth={isSelected?2:1} style={{ filter: isSelected||isHovered?'drop-shadow(0 0 8px rgba(99,102,241,0.8))':'none', transition:'all 0.2s' }}/>
                  {/* Label */}
                  <text x={x} y={y+r+13} textAnchor="middle" fill={isSelected?'#c7d2fe':hasStock?'#6ee7b7':'#9ca3af'} fontSize={9} fontWeight={isSelected?'bold':'normal'}>{o.name}</text>
                  {/* Stock badge */}
                  {hasStock && <text x={x} y={y+4} textAnchor="middle" fill="#fff" fontSize={8} fontWeight="bold">{Number(o.stockKg||0)>999?`${(Number(o.stockKg||0)/1000).toFixed(0)}T`:Math.round(Number(o.stockKg||o.totalActiveLots||0))}</text>}
                </g>
              );
            })}
          </svg>
          <div style={{ fontSize:10, color:'var(--text-muted)', marginTop:8, display:'flex', gap:16 }}>
            <span>🟢 Has active stock</span><span>⚫ No current stock</span><span>🔵 Selected</span>
          </div>
        </div>

        {/* Detail Panel */}
        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
          {selected ? (
            <div className="card" style={{ padding:'1.2rem', borderLeft:'3px solid #6366f1' }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:12 }}>
                <div>
                  <div style={{ fontWeight:900, fontSize:'1.1rem', color:'#c7d2fe' }}>{selected.name}</div>
                  <div style={{ fontSize:11, color:'var(--text-muted)' }}>{(ORIGINS_GPS[selected.name]||{}).region||'Ethiopia'}</div>
                </div>
                <button onClick={()=>setSelected(null)} style={{ background:'transparent', border:'none', color:'var(--text-muted)', cursor:'pointer', fontSize:16 }}>✕</button>
              </div>
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                {[
                  ['🏔️ Altitude', `${(ORIGINS_GPS[selected.name]||{}).altitude||1500}m asl`],
                  ['🌍 Region', (ORIGINS_GPS[selected.name]||{}).region||'Ethiopia'],
                  ['📦 Active Lots', String(selected.totalActiveLots||0)],
                  ['🔥 Roasting Jobs', String(selected.roastingJobs||0)],
                  ['⚖️ Stock (kg)', Number(selected.stockKg||0).toFixed(0)],
                  ['📈 Avg Yield', selected.avgYield?(Number(selected.avgYield).toFixed(1)+'%'):'—'],
                ].map(([label, value]) => (
                  <div key={label} style={{ display:'flex', justifyContent:'space-between', padding:'5px 0', borderBottom:'1px solid rgba(255,255,255,0.05)' }}>
                    <span style={{ fontSize:12, color:'var(--text-muted)' }}>{label}</span>
                    <span style={{ fontSize:12, fontWeight:700 }}>{value}</span>
                  </div>
                ))}
                {/* Certifications */}
                {(ORIGINS_GPS[selected.name]||{}).certifications?.length > 0 && (
                  <div style={{ marginTop:4 }}>
                    <div style={{ fontSize:11, color:'var(--text-muted)', marginBottom:4 }}>Certifications</div>
                    <div style={{ display:'flex', flexWrap:'wrap', gap:4 }}>
                      {(ORIGINS_GPS[selected.name]||{}).certifications.map((c:string) => <span key={c} style={{ padding:'2px 8px', borderRadius:20, background:'rgba(16,185,129,0.1)', color:'#10b981', fontSize:10, fontWeight:700 }}>{c}</span>)}
                    </div>
                  </div>
                )}
                {/* Lots */}
                {(selected.inventoryLots?.length ?? 0) > 0 && (
                  <div style={{ marginTop:4 }}>
                    <div style={{ fontSize:11, color:'var(--text-muted)', marginBottom:4 }}>Active Lots</div>
                    {(selected.inventoryLots ?? []).slice(0,3).map((l:any,i:number)=>(
                      <div key={i} style={{ fontSize:11, padding:'3px 0', display:'flex', justifyContent:'space-between' }}>
                        <span style={{ color:'#a5b4fc' }}>{l.lotNumber}</span>
                        <span>{Number(l.availableWeightKg||0).toFixed(0)} kg</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="card" style={{ padding:'1.2rem', textAlign:'center', color:'var(--text-muted)' }}>
              <div style={{ fontSize:32, marginBottom:8 }}>📍</div>
              <div style={{ fontWeight:700, marginBottom:4 }}>Select a Region</div>
              <div style={{ fontSize:12 }}>Click any pin on the map to view origin details, stock levels, and certifications</div>
            </div>
          )}

          {/* Quick origin list */}
          <div className="card" style={{ padding:'1rem', flex:1, overflowY:'auto', maxHeight:300 }}>
            <div style={{ fontWeight:700, fontSize:12, marginBottom:8, color:'var(--text-muted)', textTransform:'uppercase' }}>All Origins</div>
            {displayOrigins.map(o => (
              <div key={o.id} onClick={()=>setSelected(selected?.id===o.id?null:o)} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'6px 8px', borderRadius:7, cursor:'pointer', background: selected?.id===o.id?'rgba(99,102,241,0.15)':'transparent', marginBottom:2, transition:'background 0.15s' }}
                onMouseEnter={e=>(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.04)'}
                onMouseLeave={e=>(e.currentTarget as HTMLElement).style.background=selected?.id===o.id?'rgba(99,102,241,0.15)':'transparent'}>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <div style={{ width:8, height:8, borderRadius:'50%', background: Number(o.stockKg||o.totalActiveLots||0)>0?'#10b981':'#374151', flexShrink:0 }}/>
                  <span style={{ fontSize:12, fontWeight:600 }}>{o.name}</span>
                </div>
                <span style={{ fontSize:11, color:'var(--text-muted)' }}>{Number(o.stockKg||0)>0?`${Number(o.stockKg).toFixed(0)}kg`:o.totalActiveLots?`${o.totalActiveLots} lots`:'—'}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Traceability Chain */}
      <div className="card" style={{ padding:'1.5rem' }}>
        <div style={{ fontWeight:800, marginBottom:16, fontSize:14 }}>🔗 Coffee Traceability Chain</div>
        <div style={{ display:'flex', alignItems:'center', gap:0, overflowX:'auto' }}>
          {[
            { icon:'🌾', label:'Farm', sub:'GPS location\nAltitude & region', color:'#10b981' },
            { icon:'🏭', label:'Supplier', sub:'Purchase order\nPrice per kg', color:'#6366f1' },
            { icon:'📥', label:'Receiving', sub:'Weight check\nInitial inspection', color:'#f97316' },
            { icon:'🔬', label:'Quality', sub:'Grade, moisture\nDefect count', color:'#f59e0b' },
            // Processing step removed - deprecated in Phase 2C (green coffee processing is a characteristic, not a production operation)
            { icon:'🔥', label:'Roasting', sub:'Profile, temp\nTime & yield', color:'#ef4444' },
            { icon:'📦', label:'Packaging', sub:'Weight, label\nBatch no.', color:'#8b5cf6' },
            { icon:'🚚', label:'Delivery', sub:'Driver, route\nTimestamp', color:'#06b6d4' },
            { icon:'☕', label:'Customer', sub:'Final cup\nSCA score', color:'#10b981' },
          ].map((step, i, arr) => (
            <div key={i} style={{ display:'flex', alignItems:'center' }}>
              <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:6, minWidth:80 }}>
                <div style={{ width:48, height:48, borderRadius:'50%', background:`${step.color}20`, border:`2px solid ${step.color}`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:20 }}>{step.icon}</div>
                <div style={{ fontSize:11, fontWeight:800, color:'var(--text-primary)', textAlign:'center' }}>{step.label}</div>
                <div style={{ fontSize:9, color:'var(--text-muted)', textAlign:'center', lineHeight:1.3, whiteSpace:'pre-line' }}>{step.sub}</div>
              </div>
              {i < arr.length-1 && <div style={{ width:32, height:2, background:'linear-gradient(90deg,rgba(99,102,241,0.3),rgba(99,102,241,0.1))', margin:'0 4px', flexShrink:0, marginBottom:28 }}>→</div>}
            </div>
          ))}
        </div>
      </div>

      {/* Origins Table */}
      <div className="card" style={{ padding:'1.2rem' }}>
        <div style={{ fontWeight:800, marginBottom:12, fontSize:14 }}>📊 Origin Performance Summary</div>
        <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}>
          <thead><tr style={{ borderBottom:'1px solid rgba(255,255,255,0.08)' }}>
            {['Origin','Region','Altitude','Active Lots','Roasting Jobs','Stock (kg)','Avg Yield','Quality'].map(h=>(
              <th key={h} style={{ padding:'8px 12px', textAlign:'left', color:'var(--text-muted)', fontWeight:700, fontSize:11, textTransform:'uppercase' }}>{h}</th>
            ))}
          </tr></thead>
          <tbody>
            {displayOrigins.map((o,i)=>{
              const geo = ORIGINS_GPS[o.name];
              return (
                <tr key={i} onClick={()=>setSelected(selected?.id===o.id?null:o)} style={{ borderBottom:'1px solid rgba(255,255,255,0.04)', cursor:'pointer', background: selected?.id===o.id?'rgba(99,102,241,0.08)':'transparent' }}>
                  <td style={{ padding:'8px 12px', fontWeight:700, color:'#a5b4fc' }}>{o.name}</td>
                  <td style={{ padding:'8px 12px', fontSize:12 }}>{geo?.region||'Ethiopia'}</td>
                  <td style={{ padding:'8px 12px', fontSize:12 }}>{geo?.altitude||1500}m</td>
                  <td style={{ padding:'8px 12px', fontWeight:600 }}>{o.totalActiveLots||0}</td>
                  <td style={{ padding:'8px 12px' }}>{o.roastingJobs||0}</td>
                  <td style={{ padding:'8px 12px', fontWeight:700, color:'#10b981' }}>{Number(o.stockKg||0).toFixed(0)}</td>
                  <td style={{ padding:'8px 12px' }}>{o.avgYield?(Number(o.avgYield).toFixed(1)+'%'):'—'}</td>
                  <td style={{ padding:'8px 12px' }}><StarRating value={Math.min(5,Math.max(0,Math.round(Number(o.avgYield||0)/20)))}/></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
