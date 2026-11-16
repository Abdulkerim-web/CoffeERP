import { useState, useEffect, useRef } from 'react';
import api from '../lib/api';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isVoice?: boolean;
}
interface Insight {
  title: string;
  value: string;
  trend: string;
  icon: string;
}

declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

const QUICK_PROMPTS = [
  'How are our orders this week?',
  'Any stock issues I should know about?',
  'What needs my approval right now?',
  "How's our revenue looking this month?",
  'Are all machines running okay?',
  'Give me a quick business summary',
  'Any overdue payments to follow up on?',
  'How is the team doing?',
];

function trendStyle(trend: string) {
  if (trend === 'up')      return { color: '#10b981', bg: 'rgba(16,185,129,0.12)'  };
  if (trend === 'down')    return { color: '#ef4444', bg: 'rgba(239,68,68,0.12)'   };
  if (trend === 'warning') return { color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' };
  return                          { color: '#6366f1', bg: 'rgba(99,102,241,0.12)' };
}

function renderText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**'))
      return <strong key={i} style={{ color: 'var(--text-primary)', fontWeight: 800 }}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('*') && part.endsWith('*'))
      return <em key={i} style={{ color: '#a5b4fc' }}>{part.slice(1, -1)}</em>;
    return <span key={i}>{part}</span>;
  });
}

function MsgBubble({ msg }: { msg: Message }) {
  const isUser = msg.role === 'user';
  return (
    <div style={{ display:'flex', justifyContent:isUser?'flex-end':'flex-start', gap:10, alignItems:'flex-end' }}>
      {!isUser && (
        <div style={{ width:36,height:36,borderRadius:'50%',background:'linear-gradient(135deg,#6366f1,#8b5cf6)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:16,flexShrink:0 }}>☕</div>
      )}
      <div style={{ maxWidth:'78%' }}>
        <div style={{
          padding:'11px 16px',
          borderRadius: isUser?'18px 18px 4px 18px':'18px 18px 18px 4px',
          background: isUser?'linear-gradient(135deg,#6366f1,#8b5cf6)':'rgba(255,255,255,0.05)',
          border: isUser?'none':'1px solid rgba(255,255,255,0.08)',
          color:'var(--text-primary)', fontSize:14, lineHeight:1.6,
          whiteSpace:'pre-wrap', wordBreak:'break-word',
        }}>
          {msg.content.split('\n').map((line, i) => (
            <div key={i}>{renderText(line)}</div>
          ))}
        </div>
        <div style={{ fontSize:10,color:'var(--text-muted)',marginTop:3,textAlign:isUser?'right':'left',paddingLeft:isUser?0:4 }}>
          {msg.isVoice?'🎙️ ':''}{msg.timestamp.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}
        </div>
      </div>
      {isUser && (
        <div style={{ width:36,height:36,borderRadius:'50%',background:'rgba(255,255,255,0.1)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:16,flexShrink:0 }}>👤</div>
      )}
    </div>
  );
}

export default function AiAssistantPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id:'0', role:'assistant', timestamp:new Date(),
      content:"Hey there! 👋 I'm **Brew**, your ERP assistant for Design Flavor Coffee.\n\nI'm connected to your live business data — just ask me anything in plain language, like *\"how are orders?\"* or *\"any stock issues?\"*.\n\nWhat would you like to check on today?",
    },
  ]);
  const [input,          setInput]          = useState('');
  const [loading,        setLoading]        = useState(false);
  const [insights,       setInsights]       = useState<Insight[]>([]);
  const [insightsLoading,setInsightsLoading]= useState(true);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [voiceEnabled,   setVoiceEnabled]   = useState(false);
  const [voiceStatus,    setVoiceStatus]    = useState<'idle'|'listening'|'processing'|'speaking'>('idle');
  const [voiceRate,      setVoiceRate]      = useState(1.0);
  const [voiceVolume,    setVoiceVolume]    = useState(0.9);
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);

  const messagesEndRef  = useRef<HTMLDivElement>(null);
  const recognitionRef  = useRef<any>(null);

  useEffect(() => {
    setVoiceSupported(!!(window.SpeechRecognition || window.webkitSpeechRecognition));
    loadInsights();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior:'smooth' });
  }, [messages]);

  async function loadInsights() {
    setInsightsLoading(true);
    try {
      const res = await api.get('/ai/insights');
      setInsights(res.data?.data?.insights ?? []);
    } catch { /* silent */ }
    finally { setInsightsLoading(false); }
  }

  async function speak(text: string) {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    setVoiceStatus('speaking');
    const plain = text.replace(/\*\*/g,'').replace(/\*/g,'').slice(0,500);
    const utter = new SpeechSynthesisUtterance(plain);
    utter.rate = voiceRate; utter.volume = voiceVolume; utter.lang = 'en-US';
    utter.onend = () => setVoiceStatus('idle');
    utter.onerror = () => setVoiceStatus('idle');
    window.speechSynthesis.speak(utter);
  }

  function stopSpeaking() { window.speechSynthesis?.cancel(); setVoiceStatus('idle'); }

  function toggleListening() {
    if (voiceStatus === 'listening') { recognitionRef.current?.stop(); setVoiceStatus('idle'); return; }
    const SRClass = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SRClass) return;
    const r = new SRClass(); r.lang='en-US'; r.continuous=false; r.interimResults=false;
    r.onstart = () => setVoiceStatus('listening');
    r.onresult = (e: any) => { const t = e.results[0]?.[0]?.transcript??''; if(t.trim()) sendMessage(t.trim(),true); };
    r.onerror = () => setVoiceStatus('idle');
    r.onend = () => { if(voiceStatus!=='processing') setVoiceStatus('idle'); };
    recognitionRef.current = r; r.start();
  }

  async function sendMessage(text?: string, fromVoice = false) {
    const msg = (text || input).trim();
    if (!msg || loading) return;
    setInput('');
    const userMsg: Message = { id:Date.now().toString(), role:'user', content:msg, timestamp:new Date(), isVoice:fromVoice };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);
    if (!fromVoice) setVoiceStatus('processing');
    try {
      const history = messages.slice(-8).map(m => ({ role:m.role, content:m.content }));
      const res = await api.post('/ai/chat', { message:msg, history });
      const reply = res.data?.data?.reply || res.data?.data?.response || res.data?.data?.message || "I'm having trouble right now — try asking about orders, inventory, or approvals.";
      const aMsg: Message = { id:(Date.now()+1).toString(), role:'assistant', content:reply, timestamp:new Date(), isVoice:fromVoice };
      setMessages(prev => [...prev, aMsg]);
      if ((fromVoice || voiceEnabled) && voiceSupported) await speak(reply);
      else setVoiceStatus('idle');
    } catch {
      setMessages(prev => [...prev, { id:(Date.now()+1).toString(), role:'assistant', timestamp:new Date(), content:"I'm having trouble connecting. Please try again." }]);
      setVoiceStatus('idle');
    } finally { setLoading(false); }
  }

  const statusColor = voiceStatus==='idle'?'#10b981':voiceStatus==='listening'?'#ef4444':voiceStatus==='speaking'?'#f59e0b':'#6366f1';
  const statusText  = voiceStatus==='idle'?'Online · Cohere AI':voiceStatus==='listening'?'🔴 Listening...':voiceStatus==='speaking'?'🔊 Speaking...':'⏳ Thinking...';

  return (
    <div style={{ display:'flex', gap:16, height:'calc(100vh - 120px)', minHeight:500 }}>

      {/* Sidebar */}
      <div style={{ width:240, flexShrink:0, display:'flex', flexDirection:'column', gap:12 }}>

        {/* Voice */}
        <div className="card" style={{ padding:'1rem' }}>
          <div style={{ fontWeight:800, fontSize:12, color:'var(--text-muted)', marginBottom:10, letterSpacing:'0.08em', textTransform:'uppercase' }}>🎙️ Voice Mode</div>
          {!voiceSupported ? (
            <div style={{ fontSize:11, color:'#f59e0b', background:'rgba(245,158,11,0.1)', padding:'8px', borderRadius:8 }}>⚠️ Requires Chrome or Edge</div>
          ) : (
            <>
              <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:10 }}>
                <span style={{ fontSize:12, color:'var(--text-secondary)' }}>Auto-speak replies</span>
                <div onClick={()=>setVoiceEnabled(v=>!v)} style={{ width:40,height:22,borderRadius:11,background:voiceEnabled?'#6366f1':'rgba(255,255,255,0.1)',cursor:'pointer',position:'relative',transition:'background 0.2s' }}>
                  <div style={{ position:'absolute',top:3,left:voiceEnabled?20:3,width:16,height:16,borderRadius:'50%',background:'#fff',transition:'left 0.2s' }}/>
                </div>
              </div>
              <button onClick={toggleListening} disabled={loading}
                style={{ width:'100%',padding:'10px',borderRadius:10,border:`2px solid ${voiceStatus==='listening'?'#ef4444':'rgba(255,255,255,0.1)'}`,
                  background:voiceStatus==='listening'?'rgba(239,68,68,0.1)':'rgba(255,255,255,0.04)',
                  color:voiceStatus==='listening'?'#ef4444':'var(--text-secondary)',
                  fontWeight:700,fontSize:13,cursor:loading?'not-allowed':'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:6,transition:'all 0.2s' }}>
                {voiceStatus==='listening'?'⏹ Stop':'🎙️ Speak'}
              </button>
              {voiceStatus==='speaking' && (
                <button onClick={stopSpeaking} style={{ width:'100%',marginTop:6,padding:'7px',borderRadius:8,border:'1px solid rgba(245,158,11,0.3)',background:'rgba(245,158,11,0.08)',color:'#f59e0b',fontWeight:700,fontSize:12,cursor:'pointer' }}>
                  ⏹ Stop Speaking
                </button>
              )}
              <button onClick={()=>setShowVoiceSettings(s=>!s)} style={{ width:'100%',marginTop:6,padding:'5px',background:'transparent',border:'none',color:'var(--text-muted)',fontSize:11,cursor:'pointer' }}>
                {showVoiceSettings?'▲':'▼'} Voice Settings
              </button>
              {showVoiceSettings && (
                <div style={{ display:'flex',flexDirection:'column',gap:6,marginTop:4 }}>
                  <div style={{ display:'flex',alignItems:'center',gap:6 }}>
                    <span style={{ fontSize:10,color:'var(--text-muted)',width:44 }}>Speed</span>
                    <input type="range" min={0.5} max={2} step={0.1} value={voiceRate} onChange={e=>setVoiceRate(Number(e.target.value))} style={{ flex:1,accentColor:'#8b5cf6' }}/>
                    <span style={{ fontSize:10,color:'var(--text-muted)',width:24 }}>{voiceRate}x</span>
                  </div>
                  <div style={{ display:'flex',alignItems:'center',gap:6 }}>
                    <span style={{ fontSize:10,color:'var(--text-muted)',width:44 }}>Volume</span>
                    <input type="range" min={0} max={1} step={0.1} value={voiceVolume} onChange={e=>setVoiceVolume(Number(e.target.value))} style={{ flex:1,accentColor:'#8b5cf6' }}/>
                    <span style={{ fontSize:10,color:'var(--text-muted)',width:24 }}>{Math.round(voiceVolume*100)}%</span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Quick prompts */}
        <div className="card" style={{ padding:'1rem', flex:1, overflowY:'auto' }}>
          <div style={{ fontWeight:700,fontSize:12,color:'var(--text-muted)',marginBottom:10,letterSpacing:'0.08em',textTransform:'uppercase' }}>Quick Questions</div>
          <div style={{ display:'flex',flexDirection:'column',gap:5 }}>
            {QUICK_PROMPTS.map((p,i) => (
              <button key={i} onClick={()=>sendMessage(p)} disabled={loading}
                style={{ padding:'8px 10px',background:'rgba(255,255,255,0.03)',border:'1px solid rgba(255,255,255,0.07)',borderRadius:8,color:'var(--text-secondary)',fontSize:11,cursor:'pointer',textAlign:'left',lineHeight:1.4,transition:'all 0.15s' }}
                onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background='rgba(99,102,241,0.12)';(e.currentTarget as HTMLElement).style.color='#a5b4fc';}}
                onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.03)';(e.currentTarget as HTMLElement).style.color='var(--text-secondary)';}}>
                💬 {p}
              </button>
            ))}
          </div>
        </div>

        {/* Live snapshot */}
        {!insightsLoading && insights.length > 0 && (
          <div className="card" style={{ padding:'1rem' }}>
            <div style={{ fontWeight:700,fontSize:12,color:'var(--text-muted)',marginBottom:8,textTransform:'uppercase',letterSpacing:'0.08em' }}>📊 Live Snapshot</div>
            <div style={{ display:'flex',flexDirection:'column',gap:5 }}>
              {insights.map((ins,i) => {
                const st = trendStyle(ins.trend);
                return (
                  <div key={i} onClick={()=>sendMessage(`Tell me about: ${ins.title}`)}
                    style={{ display:'flex',justifyContent:'space-between',alignItems:'center',padding:'5px 8px',borderRadius:7,background:st.bg,cursor:'pointer' }}
                    onMouseEnter={e=>(e.currentTarget as HTMLElement).style.opacity='0.8'}
                    onMouseLeave={e=>(e.currentTarget as HTMLElement).style.opacity='1'}>
                    <span style={{ fontSize:11,color:'var(--text-secondary)' }}>{ins.icon} {ins.title}</span>
                    <span style={{ fontSize:11,fontWeight:800,color:st.color }}>{ins.value}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Main chat */}
      <div style={{ flex:1, display:'flex', flexDirection:'column', minWidth:0 }}>

        {/* Header */}
        <div className="card" style={{ padding:'1rem 1.2rem',marginBottom:12,display:'flex',alignItems:'center',gap:12,flexShrink:0 }}>
          <div style={{ width:44,height:44,borderRadius:'50%',background:'linear-gradient(135deg,#6366f1,#8b5cf6)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:22,flexShrink:0 }}>☕</div>
          <div style={{ flex:1 }}>
            <div style={{ fontWeight:800,color:'var(--text-primary)',fontSize:'1rem' }}>Brew — ERP Assistant</div>
            <div style={{ fontSize:12,color:'var(--text-muted)',display:'flex',alignItems:'center',gap:5 }}>
              <span style={{ width:7,height:7,borderRadius:'50%',background:statusColor,display:'inline-block' }}/>
              {statusText}
            </div>
          </div>
          <button onClick={()=>setMessages([messages[0]])} style={{ padding:'5px 12px',borderRadius:8,border:'1px solid rgba(255,255,255,0.08)',background:'transparent',color:'var(--text-muted)',fontSize:11,cursor:'pointer',fontWeight:600 }}>
            🗑️ Clear
          </button>
        </div>

        {/* Messages */}
        <div className="card" style={{ flex:1,overflowY:'auto',padding:'1.2rem',display:'flex',flexDirection:'column',gap:16,marginBottom:12 }}>
          {messages.map(msg => <MsgBubble key={msg.id} msg={msg}/>)}
          {loading && (
            <div style={{ display:'flex',gap:10,alignItems:'flex-end' }}>
              <div style={{ width:36,height:36,borderRadius:'50%',background:'linear-gradient(135deg,#6366f1,#8b5cf6)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:16,flexShrink:0 }}>☕</div>
              <div style={{ padding:'12px 18px',borderRadius:'18px 18px 18px 4px',background:'rgba(99,102,241,0.08)',border:'1px solid rgba(99,102,241,0.2)',display:'flex',alignItems:'center',gap:4 }}>
                <span style={{ fontSize:12,color:'var(--text-muted)',fontStyle:'italic',marginRight:6 }}>Brew is thinking</span>
                {[0,1,2].map(i=><div key={i} style={{ width:7,height:7,borderRadius:'50%',background:'#8b5cf6',animation:`bounce 1.2s ${i*0.18}s infinite ease-in-out` }}/>)}
              </div>
            </div>
          )}
          <div ref={messagesEndRef}/>
        </div>

        {/* Input */}
        <div className="card" style={{ padding:'0.75rem 1rem',display:'flex',gap:10,alignItems:'flex-end',flexShrink:0 }}>
          {voiceSupported && (
            <button onClick={toggleListening} disabled={loading}
              style={{ width:40,height:40,borderRadius:'50%',border:`2px solid ${voiceStatus==='listening'?'#ef4444':'rgba(255,255,255,0.1)'}`,
                background:voiceStatus==='listening'?'rgba(239,68,68,0.15)':'rgba(255,255,255,0.04)',
                color:voiceStatus==='listening'?'#ef4444':'var(--text-muted)',
                fontSize:16,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,transition:'all 0.2s' }}>
              🎙️
            </button>
          )}
          <textarea value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendMessage();} }}
            placeholder="Ask Brew anything... (Enter to send)"
            rows={1}
            style={{ flex:1,background:'rgba(255,255,255,0.05)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:12,color:'var(--text-primary)',fontSize:14,padding:'10px 14px',resize:'none',outline:'none',fontFamily:'inherit',lineHeight:1.5,maxHeight:120,overflowY:'auto',transition:'border-color 0.2s' }}
            onFocus={e=>(e.target as HTMLTextAreaElement).style.borderColor='rgba(99,102,241,0.5)'}
            onBlur={e=>(e.target as HTMLTextAreaElement).style.borderColor='rgba(255,255,255,0.1)'}/>
          <button onClick={()=>sendMessage()} disabled={!input.trim()||loading}
            style={{ width:42,height:42,borderRadius:'50%',border:'none',background:'linear-gradient(135deg,#6366f1,#8b5cf6)',fontSize:18,cursor:(!input.trim()||loading)?'not-allowed':'pointer',opacity:(!input.trim()||loading)?0.4:1,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,transition:'opacity 0.2s' }}>
            ➤
          </button>
        </div>
      </div>
    </div>
  );
}
