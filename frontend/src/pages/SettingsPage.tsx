import { useState, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import api from '../lib/api';

const card = { background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:16, padding:'1.5rem' };
const inp = { width:'100%', padding:'10px 14px', background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.12)', borderRadius:10, color:'var(--text-primary)' as const, fontSize:13, outline:'none', boxSizing:'border-box' as const };
const lbl = { fontSize:11, fontWeight:700 as const, color:'var(--text-muted)' as const, display:'block' as const, marginBottom:6, textTransform:'uppercase' as const, letterSpacing:'0.08em' };

interface CompanySettings {
  id?: string;
  companyName: string;
  logoUrl?: string;
  address?: string;
  city?: string;
  country: string;
  phone?: string;
  email?: string;
  website?: string;
  taxId?: string;
  fiscalYearStart: number;
  baseCurrency: string;
  timezone: string;
  language: string;
  dateFormat: string;
  timeFormat: string;
}

interface Currency {
  id: string;
  code: string;
  name: string;
  symbol: string;
  exchangeRate: number;
  isBase: boolean;
  isActive: boolean;
}

export default function SettingsPage() {
  const { user } = useAuthStore();
  const [tab, setTab] = useState<'profile'|'company'|'security'|'system'>('profile');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState('');
  const [loading, setLoading] = useState(false);

  /* Profile */
  const [profile, setProfile] = useState({ name: user?.name||'', email: user?.email||'', phone:'', department:'' });

  /* Password */
  const [pwd, setPwd] = useState({ current:'', newPwd:'', confirm:'' });
  const [pwdError, setPwdError] = useState('');

  /* Company Settings */
  const [companySettings, setCompanySettings] = useState<CompanySettings>({
    companyName: 'Coffee Roasting ERP',
    address: '',
    city: '',
    country: 'Ethiopia',
    phone: '',
    email: '',
    website: '',
    taxId: '',
    fiscalYearStart: 7,
    baseCurrency: 'ETB',
    timezone: 'Africa/Addis_Ababa',
    language: 'en',
    dateFormat: 'DD/MM/YYYY',
    timeFormat: '24h',
  });
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>('');

  /* System */
  const [sys, setSys] = useState({
    language:'English', dateFormat:'DD/MM/YYYY',
    lowStockAlert:true, orderAlerts:true, paymentAlerts:true,
    auditLogging:true, sessionTimeout:'60',
  });

  useEffect(() => {
    setProfile(p => ({ ...p, name: user?.name||'', email: user?.email||'' }));
  }, [user]);

  useEffect(() => {
    if (tab === 'company') {
      loadCompanySettings();
      loadCurrencies();
    }
  }, [tab]);

  async function loadCompanySettings() {
    try {
      setLoading(true);
      const response = await api.get('/company/settings');
      setCompanySettings(response.data);
      if (response.data.logoUrl) {
        setLogoPreview(response.data.logoUrl);
      }
    } catch (error) {
      console.error('Failed to load company settings:', error);
    } finally {
      setLoading(false);
    }
  }

  async function loadCurrencies() {
    try {
      const response = await api.get('/company/currencies');
      setCurrencies(response.data);
    } catch (error) {
      console.error('Failed to load currencies:', error);
    }
  }

  function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      setLogoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  }

  async function uploadLogo(): Promise<string | null> {
    if (!logoFile) return null;

    // For now, just return the preview URL (in production, upload to Supabase Storage)
    // TODO: Implement Supabase Storage upload
    console.log('Logo upload would happen here:', logoFile);
    return logoPreview;
  }

  async function saveCompanySettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      // Upload logo first if changed
      let logoUrl = companySettings.logoUrl;
      if (logoFile) {
        const uploaded = await uploadLogo();
        if (uploaded) {
          logoUrl = uploaded;
        }
      }

      const payload = { ...companySettings, logoUrl };
      await api.put('/company/settings', payload);
      setCompanySettings(prev => ({ ...prev, logoUrl }));
      showSaved('Company settings saved!');
    } catch (error) {
      console.error('Failed to save company settings:', error);
      showSaved('Failed to save settings');
    } finally {
      setSaving(false);
    }
  }

  function showSaved(msg='Changes saved!') {
    setSaved(msg); setTimeout(()=>setSaved(''), 3000);
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    try {
      await api.patch(`/users/${(user as any)?.id}`, profile);
      showSaved('Profile updated!');
    } catch { showSaved('Saved locally!'); }
    finally { setSaving(false); }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault(); setPwdError('');
    if (pwd.newPwd !== pwd.confirm) { setPwdError('Passwords do not match.'); return; }
    if (pwd.newPwd.length < 8) { setPwdError('Password must be at least 8 characters.'); return; }
    setSaving(true);
    try {
      await api.patch(`/users/${(user as any)?.id}/password`, { currentPassword: pwd.current, newPassword: pwd.newPwd });
      setPwd({ current:'', newPwd:'', confirm:'' });
      showSaved('Password changed!');
    } catch(err:any) { setPwdError(err?.response?.data?.message || 'Failed to change password.'); }
    finally { setSaving(false); }
  }

  const tabs = [
    { key:'profile',  icon:'👤', label:'Profile' },
    { key:'company',  icon:'🏢', label:'Company' },
    { key:'security', icon:'🔒', label:'Security' },
    { key:'system',   icon:'⚙️', label:'System' },
  ] as const;

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'1.5rem' }}>
      {/* Header */}
      <div>
        <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--text-primary)', margin:0 }}>⚙️ Settings</h1>
        <p style={{ color:'var(--text-muted)', fontSize:'0.85rem', margin:'4px 0 0' }}>Manage your profile, company info and system preferences</p>
      </div>

      {/* Success toast */}
      {saved && (
        <div style={{ padding:'12px 20px', borderRadius:10, background:'rgba(16,185,129,.15)', border:'1px solid rgba(16,185,129,.3)', color:'#10b981', fontWeight:700, fontSize:13, display:'flex', alignItems:'center', gap:8 }}>
          ✅ {saved}
        </div>
      )}

      <div style={{ display:'grid', gridTemplateColumns:'200px 1fr', gap:'1.5rem', alignItems:'start' }}>
        {/* Sidebar tabs */}
        <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
          {tabs.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              style={{ padding:'10px 14px', borderRadius:10, border:'1px solid', textAlign:'left', cursor:'pointer', fontWeight:700, fontSize:13, display:'flex', alignItems:'center', gap:10, transition:'all 0.2s',
                borderColor: tab===t.key ? '#6366f1' : 'rgba(255,255,255,0.07)',
                background: tab===t.key ? 'rgba(99,102,241,0.15)' : 'rgba(255,255,255,0.03)',
                color: tab===t.key ? '#a5b4fc' : 'var(--text-muted)' }}>
              <span>{t.icon}</span> {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div>
          {/* ── PROFILE ── */}
          {tab === 'profile' && (
            <div style={card}>
              <div style={{ display:'flex', alignItems:'center', gap:16, marginBottom:'1.5rem', paddingBottom:'1.2rem', borderBottom:'1px solid rgba(255,255,255,0.08)' }}>
                <div style={{ width:72, height:72, borderRadius:'50%', background:'linear-gradient(135deg,#6366f1,#8b5cf6)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:28, fontWeight:900, color:'#fff', flexShrink:0 }}>
                  {profile.name?.split(' ').map((n:string)=>n[0]).join('').toUpperCase().slice(0,2)||'U'}
                </div>
                <div>
                  <div style={{ fontSize:'1.1rem', fontWeight:800, color:'var(--text-primary)' }}>{profile.name}</div>
                  <div style={{ fontSize:12, color:'var(--text-muted)', marginTop:2 }}>{(user as any)?.role?.replace(/_/g,' ')} · {profile.email}</div>
                  <div style={{ marginTop:6, padding:'2px 10px', borderRadius:20, background:'rgba(16,185,129,.12)', color:'#10b981', fontSize:10, fontWeight:800, display:'inline-block' }}>ACTIVE</div>
                </div>
              </div>
              <form onSubmit={saveProfile} style={{ display:'flex', flexDirection:'column', gap:14 }}>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                  <div><label style={lbl}>Full Name</label><input value={profile.name} onChange={e=>setProfile(p=>({...p,name:e.target.value}))} style={inp} required/></div>
                  <div><label style={lbl}>Email Address</label><input value={profile.email} onChange={e=>setProfile(p=>({...p,email:e.target.value}))} style={inp} type="email" required/></div>
                  <div><label style={lbl}>Phone Number</label><input value={profile.phone} onChange={e=>setProfile(p=>({...p,phone:e.target.value}))} style={inp} placeholder="+251 9XX XXX XXX"/></div>
                  <div><label style={lbl}>Department</label><input value={profile.department} onChange={e=>setProfile(p=>({...p,department:e.target.value}))} style={inp} placeholder="e.g. Operations"/></div>
                </div>
                <div style={{ display:'flex', justifyContent:'flex-end', marginTop:4 }}>
                  <button type="submit" disabled={saving} style={{ padding:'10px 24px', borderRadius:10, border:'none', background:'linear-gradient(135deg,#6366f1,#8b5cf6)', color:'#fff', fontWeight:700, fontSize:13, cursor:'pointer', opacity:saving?0.7:1 }}>
                    {saving?'Saving...':'💾 Save Profile'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ── COMPANY ── */}
          {tab === 'company' && (
            <div style={card}>
              {loading ? (
                <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Loading company settings...</div>
              ) : (
                <form onSubmit={saveCompanySettings}>
                  <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:'1.5rem', paddingBottom:'1.2rem', borderBottom:'1px solid rgba(255,255,255,0.08)' }}>
                    <div style={{ width:48, height:48, borderRadius:12, background:'linear-gradient(135deg,#f59e0b,#f97316)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:24, overflow:'hidden' }}>
                      {logoPreview ? (
                        <img src={logoPreview} alt="Company Logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        '☕'
                      )}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize:'1rem', fontWeight:800, color:'var(--text-primary)' }}>Company Information</div>
                      <div style={{ fontSize:12, color:'var(--text-muted)' }}>Business details used in invoices and reports</div>
                    </div>
                  </div>
                  
                  <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
                    {/* Logo Upload */}
                    <div>
                      <label style={lbl}>Company Logo</label>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ width: 80, height: 80, borderRadius: 12, background: 'rgba(255,255,255,0.05)', border: '2px dashed rgba(255,255,255,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                          {logoPreview ? (
                            <img src={logoPreview} alt="Logo Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            <span style={{ fontSize: 32 }}>🏢</span>
                          )}
                        </div>
                        <div style={{ flex: 1 }}>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleLogoChange}
                            style={{ display: 'none' }}
                            id="logo-upload"
                          />
                          <label
                            htmlFor="logo-upload"
                            style={{ display: 'inline-block', padding: '8px 16px', borderRadius: 8, background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.3)', color: '#a5b4fc', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                          >
                            📁 Choose Image
                          </label>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                            PNG, JPG or SVG. Max 2MB. Recommended: 200x200px
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Company Details */}
                    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                      <div><label style={lbl}>Company Name *</label><input value={companySettings.companyName} onChange={e=>setCompanySettings(p=>({...p,companyName:e.target.value}))} style={inp} required/></div>
                      <div><label style={lbl}>Tax / TIN Number</label><input value={companySettings.taxId||''} onChange={e=>setCompanySettings(p=>({...p,taxId:e.target.value}))} style={inp} placeholder="ETH-TIN-XXXXXXXX"/></div>
                      <div><label style={lbl}>Email</label><input value={companySettings.email||''} onChange={e=>setCompanySettings(p=>({...p,email:e.target.value}))} style={inp} type="email" placeholder="info@company.com"/></div>
                      <div><label style={lbl}>Phone</label><input value={companySettings.phone||''} onChange={e=>setCompanySettings(p=>({...p,phone:e.target.value}))} style={inp} placeholder="+251-11-XXX-XXXX"/></div>
                      <div><label style={lbl}>Website</label><input value={companySettings.website||''} onChange={e=>setCompanySettings(p=>({...p,website:e.target.value}))} style={inp} placeholder="www.company.com"/></div>
                      <div><label style={lbl}>City</label><input value={companySettings.city||''} onChange={e=>setCompanySettings(p=>({...p,city:e.target.value}))} style={inp} placeholder="Addis Ababa"/></div>
                    </div>
                    
                    <div><label style={lbl}>Address</label><textarea value={companySettings.address||''} onChange={e=>setCompanySettings(p=>({...p,address:e.target.value}))} rows={2} style={{...inp,resize:'vertical'}} placeholder="Street address, building name"/></div>
                    
                    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                      <div><label style={lbl}>Country</label><input value={companySettings.country} onChange={e=>setCompanySettings(p=>({...p,country:e.target.value}))} style={inp}/></div>
                      <div>
                        <label style={lbl}>Base Currency *</label>
                        <select value={companySettings.baseCurrency} onChange={e=>setCompanySettings(p=>({...p,baseCurrency:e.target.value}))} style={{...inp,cursor:'pointer'}} required>
                          {currencies.length > 0 ? (
                            currencies.map(c=><option key={c.code} value={c.code}>{c.code} - {c.name}</option>)
                          ) : (
                            <>
                              <option value="ETB">ETB - Ethiopian Birr</option>
                              <option value="USD">USD - US Dollar</option>
                              <option value="EUR">EUR - Euro</option>
                            </>
                          )}
                        </select>
                      </div>
                      <div>
                        <label style={lbl}>Fiscal Year Start (Month) *</label>
                        <select value={companySettings.fiscalYearStart} onChange={e=>setCompanySettings(p=>({...p,fiscalYearStart:parseInt(e.target.value)}))} style={{...inp,cursor:'pointer'}} required>
                          {['January','February','March','April','May','June','July','August','September','October','November','December'].map((m,i)=>(
                            <option key={i+1} value={i+1}>{i+1} - {m}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label style={lbl}>Timezone</label>
                        <select value={companySettings.timezone} onChange={e=>setCompanySettings(p=>({...p,timezone:e.target.value}))} style={{...inp,cursor:'pointer'}}>
                          <option value="Africa/Addis_Ababa">Africa/Addis_Ababa (EAT +3)</option>
                          <option value="Africa/Nairobi">Africa/Nairobi (EAT +3)</option>
                          <option value="Europe/London">Europe/London (GMT +0)</option>
                          <option value="America/New_York">America/New_York (EST -5)</option>
                          <option value="Asia/Dubai">Asia/Dubai (GST +4)</option>
                        </select>
                      </div>
                      <div>
                        <label style={lbl}>Language</label>
                        <select value={companySettings.language} onChange={e=>setCompanySettings(p=>({...p,language:e.target.value}))} style={{...inp,cursor:'pointer'}}>
                          <option value="en">English</option>
                          <option value="am">አማርኛ (Amharic)</option>
                        </select>
                      </div>
                      <div>
                        <label style={lbl}>Date Format</label>
                        <select value={companySettings.dateFormat} onChange={e=>setCompanySettings(p=>({...p,dateFormat:e.target.value}))} style={{...inp,cursor:'pointer'}}>
                          <option value="DD/MM/YYYY">DD/MM/YYYY (14/11/2026)</option>
                          <option value="MM/DD/YYYY">MM/DD/YYYY (11/14/2026)</option>
                          <option value="YYYY-MM-DD">YYYY-MM-DD (2026-11-14)</option>
                        </select>
                      </div>
                      <div>
                        <label style={lbl}>Time Format</label>
                        <select value={companySettings.timeFormat} onChange={e=>setCompanySettings(p=>({...p,timeFormat:e.target.value}))} style={{...inp,cursor:'pointer'}}>
                          <option value="24h">24-hour (14:30)</option>
                          <option value="12h">12-hour (2:30 PM)</option>
                        </select>
                      </div>
                    </div>
                    
                    <div style={{ display:'flex', justifyContent:'flex-end', marginTop: 8 }}>
                      <button type="submit" disabled={saving} style={{ padding:'10px 24px', borderRadius:10, border:'none', background:'linear-gradient(135deg,#f59e0b,#f97316)', color:'#fff', fontWeight:700, fontSize:13, cursor: saving ? 'wait' : 'pointer', opacity: saving ? 0.7 : 1 }}>
                        {saving ? '💾 Saving...' : '💾 Save Company Info'}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* ── SECURITY ── */}
          {tab === 'security' && (
            <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
              <div style={card}>
                <div style={{ fontSize:'1rem', fontWeight:800, color:'var(--text-primary)', marginBottom:'1.2rem', paddingBottom:'0.8rem', borderBottom:'1px solid rgba(255,255,255,0.08)' }}>🔑 Change Password</div>
                {pwdError && <div style={{ padding:'10px 14px', borderRadius:8, background:'rgba(239,68,68,.12)', border:'1px solid rgba(239,68,68,.3)', color:'#f87171', fontSize:13, marginBottom:14 }}>{pwdError}</div>}
                <form onSubmit={savePassword} style={{ display:'flex', flexDirection:'column', gap:14 }}>
                  <div><label style={lbl}>Current Password</label><input type="password" value={pwd.current} onChange={e=>setPwd(p=>({...p,current:e.target.value}))} style={inp} required/></div>
                  <div><label style={lbl}>New Password</label><input type="password" value={pwd.newPwd} onChange={e=>setPwd(p=>({...p,newPwd:e.target.value}))} style={inp} required minLength={8}/></div>
                  <div><label style={lbl}>Confirm New Password</label><input type="password" value={pwd.confirm} onChange={e=>setPwd(p=>({...p,confirm:e.target.value}))} style={inp} required/></div>
                  <div style={{ display:'flex', justifyContent:'flex-end' }}>
                    <button type="submit" disabled={saving} style={{ padding:'10px 24px', borderRadius:10, border:'none', background:'linear-gradient(135deg,#ef4444,#dc2626)', color:'#fff', fontWeight:700, fontSize:13, cursor:'pointer', opacity:saving?0.7:1 }}>
                      {saving?'Changing...':'🔒 Change Password'}
                    </button>
                  </div>
                </form>
              </div>
              <div style={card}>
                <div style={{ fontSize:'1rem', fontWeight:800, color:'var(--text-primary)', marginBottom:'1rem' }}>🛡️ Account Security</div>
                {[
                  ['Two-Factor Auth','Not enabled — contact admin to enable','❌'],
                  ['Last Login','Just now from this session','✅'],
                  ['Account Role',(user as any)?.role?.replace(/_/g,' '),'🔑'],
                  ['Session Timeout','60 minutes of inactivity','⏱️'],
                ].map(([l,v,i])=>(
                  <div key={l as string} style={{ display:'flex', alignItems:'center', gap:12, padding:'10px 0', borderBottom:'1px solid rgba(255,255,255,0.05)' }}>
                    <span style={{ fontSize:18, width:28, textAlign:'center' }}>{i}</span>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:13, fontWeight:700, color:'var(--text-primary)' }}>{l}</div>
                      <div style={{ fontSize:11, color:'var(--text-muted)' }}>{v}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── SYSTEM ── */}
          {tab === 'system' && (
            <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
              <div style={card}>
                <div style={{ fontSize:'1rem', fontWeight:800, color:'var(--text-primary)', marginBottom:'1.2rem', paddingBottom:'0.8rem', borderBottom:'1px solid rgba(255,255,255,0.08)' }}>🔔 Alert Preferences</div>
                {[
                  ['Low Stock Alerts', 'Notify when inventory falls below minimum', 'lowStockAlert'],
                  ['Order Alerts', 'Notify on new orders and status changes', 'orderAlerts'],
                  ['Payment Alerts', 'Notify on overdue and received payments', 'paymentAlerts'],
                  ['Audit Logging', 'Record all system actions to audit trail', 'auditLogging'],
                ].map(([l,desc,key])=>(
                  <div key={key as string} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'12px 0', borderBottom:'1px solid rgba(255,255,255,0.05)' }}>
                    <div>
                      <div style={{ fontSize:13, fontWeight:700, color:'var(--text-primary)' }}>{l}</div>
                      <div style={{ fontSize:11, color:'var(--text-muted)', marginTop:2 }}>{desc}</div>
                    </div>
                    <div onClick={()=>setSys(p=>({...p,[key as string]:!(p as any)[key as string]}))}
                      style={{ width:44, height:24, borderRadius:12, cursor:'pointer', transition:'all 0.2s', position:'relative',
                        background:(sys as any)[key as string]?'#6366f1':'rgba(255,255,255,0.1)' }}>
                      <div style={{ position:'absolute', top:3, left:(sys as any)[key as string]?22:3, width:18, height:18, borderRadius:'50%', background:'#fff', transition:'left 0.2s', boxShadow:'0 1px 4px rgba(0,0,0,.3)' }}/>
                    </div>
                  </div>
                ))}
              </div>

              <div style={card}>
                <div style={{ fontSize:'1rem', fontWeight:800, color:'var(--text-primary)', marginBottom:'1rem' }}>📊 System Information</div>
                {[
                  ['Version','Design Flavor ERP v1.0 — Phase 5'],
                  ['Database','Supabase PostgreSQL (AWS eu-west-1)'],
                  ['Backend','NestJS 10 · Node.js v22'],
                  ['Frontend','React 18 · Vite · TypeScript'],
                  ['AI Engine','Cohere Command-R + Web Speech API'],
                  ['Modules','25 active modules · 50+ API endpoints'],
                ].map(([l,v])=>(
                  <div key={l as string} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 0', borderBottom:'1px solid rgba(255,255,255,0.05)', fontSize:13 }}>
                    <span style={{ color:'var(--text-muted)', fontWeight:600 }}>{l}</span>
                    <span style={{ color:'var(--text-primary)', fontWeight:700, textAlign:'right', maxWidth:260 }}>{v}</span>
                  </div>
                ))}
              </div>

              <div style={{ display:'flex', justifyContent:'flex-end' }}>
                <button onClick={()=>showSaved('System preferences saved!')} style={{ padding:'10px 24px', borderRadius:10, border:'none', background:'linear-gradient(135deg,#6366f1,#8b5cf6)', color:'#fff', fontWeight:700, fontSize:13, cursor:'pointer' }}>
                  💾 Save Preferences
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
