import React from 'react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: number;
  /** alias for maxWidth (some pages use width) */
  width?: number;
  /** emoji shown next to title */
  icon?: string;
}

export default function Modal({ open, onClose, title, children, maxWidth, width, icon }: ModalProps) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const w = maxWidth ?? width ?? 480;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.75)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000, padding:24 }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="card" style={{ width:'100%', maxWidth:w, padding:'1.5rem', maxHeight:'90vh', overflowY:'auto' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'1.2rem' }}>
          <h2 style={{ margin:0, fontSize:'1.1rem', color:'var(--text-primary)', fontWeight:800 }}>
            {icon && <span style={{ marginRight:8 }}>{icon}</span>}{title}
          </h2>
          <button type="button" aria-label="Close modal" onClick={onClose} style={{ background:'none', border:'none', fontSize:20, cursor:'pointer', color:'var(--text-muted)', lineHeight:1, padding:4 }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ─────────────────────────── Badge ─────────────────────────── */
const badgeMap: Record<string,{bg:string;text:string}> = {
  ACTIVE:       { bg:'rgba(16,185,129,.18)',  text:'#10b981' },
  INACTIVE:     { bg:'rgba(100,116,139,.15)', text:'#64748b' },
  PASSED:       { bg:'rgba(16,185,129,.18)',  text:'#10b981' },
  FAILED:       { bg:'rgba(244,63,94,.18)',   text:'#f43f5e' },
  PENDING:      { bg:'rgba(245,158,11,.18)',  text:'#f59e0b' },
  APPROVED:     { bg:'rgba(16,185,129,.18)',  text:'#10b981' },
  REJECTED:     { bg:'rgba(239,68,68,.18)',   text:'#ef4444' },
  COMPLETED:    { bg:'rgba(16,185,129,.18)',  text:'#10b981' },
  IN_PROGRESS:  { bg:'rgba(245,158,11,.18)',  text:'#f59e0b' },
  IDLE:         { bg:'rgba(100,116,139,.15)', text:'#94a3b8' },
  MAINTENANCE:  { bg:'rgba(239,68,68,.18)',   text:'#ef4444' },
  DRAFT:        { bg:'rgba(100,116,139,.15)', text:'#64748b' },
  SHIPPED:      { bg:'rgba(99,102,241,.18)',  text:'#6366f1' },
  DELIVERED:    { bg:'rgba(16,185,129,.18)',  text:'#10b981' },
  CANCELLED:    { bg:'rgba(239,68,68,.18)',   text:'#ef4444' },
  FINALIZED:    { bg:'rgba(99,102,241,.18)',  text:'#6366f1' },
  GREEN:        { bg:'rgba(16,185,129,.18)',  text:'#10b981' },
  ROASTED:      { bg:'rgba(245,158,11,.18)',  text:'#f59e0b' },
  GROUND:       { bg:'rgba(168,85,247,.18)',  text:'#a855f7' },
  SCHEDULED:    { bg:'rgba(59,130,246,.18)',  text:'#3b82f6' },
  PACKED:       { bg:'rgba(99,102,241,.18)',  text:'#6366f1' },
  SOLD:         { bg:'rgba(6,182,212,.18)',   text:'#06b6d4' },
  CREDIT:       { bg:'rgba(16,185,129,.18)',  text:'#10b981' },
  DEBIT:        { bg:'rgba(239,68,68,.18)',   text:'#ef4444' },
  SENT:         { bg:'rgba(99,102,241,.18)',  text:'#6366f1' },
  PARTIALLY_RECEIVED: { bg:'rgba(245,158,11,.18)', text:'#f59e0b' },
  FULLY_RECEIVED:     { bg:'rgba(16,185,129,.18)', text:'#10b981' },
  ACCEPTED:     { bg:'rgba(16,185,129,.18)',  text:'#10b981' },
  COUNTERPROPOSED: { bg:'rgba(245,158,11,.18)', text:'#f59e0b' },
  CONFIRMED:    { bg:'rgba(16,185,129,.18)',  text:'#10b981' },
  PARTIAL:      { bg:'rgba(245,158,11,.18)',  text:'#f59e0b' },
  HOLDING:      { bg:'rgba(99,102,241,.15)',  text:'#818cf8' },
  AWAITING_ACCEPTANCE: { bg:'rgba(14,165,233,.15)', text:'#0ea5e9' },
  QUARANTINED:  { bg:'rgba(239,68,68,.2)',    text:'#ef4444' },
  RETURNED:     { bg:'rgba(239,68,68,.15)',   text:'#f43f5e' },
  PRESENT:      { bg:'rgba(16,185,129,.18)',  text:'#10b981' },
  LATE:         { bg:'rgba(245,158,11,.18)',  text:'#f59e0b' },
  REMOTE:       { bg:'rgba(6,182,212,.18)',   text:'#06b6d4' },
  HALF_DAY:     { bg:'rgba(168,85,247,.18)',  text:'#a855f7' },
  ON_LEAVE:     { bg:'rgba(99,102,241,.18)',  text:'#818cf8' },
  ABSENT:       { bg:'rgba(244,63,94,.18)',   text:'#f43f5e' },
  HOLIDAY:      { bg:'rgba(59,130,246,.18)',  text:'#3b82f6' },
};

export function Badge({ status }: { status: string }) {
  const c = badgeMap[status] ?? { bg:'rgba(255,255,255,0.07)', text:'#94a3b8' };
  return (
    <span style={{
      padding:'2px 9px', borderRadius:20, fontSize:10, fontWeight:700,
      background:c.bg, color:c.text, textTransform:'uppercase', letterSpacing:'0.05em', whiteSpace:'nowrap',
    }}>
      {status?.replace(/_/g,' ')}
    </span>
  );
}

/* ─────────────────────────── SubmitBtn ─────────────────────── */
export function SubmitBtn({
  loading, label, onCancel,
}: {
  loading: boolean;
  label: string;
  onCancel?: () => void;
}) {
  return (
    <div style={{ display:'flex', gap:10, marginTop:8 }}>
      {onCancel && (
        <button type="button" onClick={onCancel}
          style={{ flex:1, padding:'10px', borderRadius:8, border:'1px solid rgba(255,255,255,.1)', background:'transparent', color:'var(--text-secondary)', cursor:'pointer', fontWeight:700, fontSize:13 }}>
          Cancel
        </button>
      )}
      <button type="submit" disabled={loading}
        style={{ flex:2, padding:'10px', borderRadius:8, border:'none', background:'linear-gradient(135deg,#6366f1,#8b5cf6)', color:'#fff', fontWeight:800, fontSize:13, cursor:loading?'wait':'pointer', opacity:loading?0.7:1 }}>
        {loading ? 'Saving...' : label}
      </button>
    </div>
  );
}

/* ─────────────────────────── Form helpers ───────────────────── */
export function ModalField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom:14 }}>
      <label style={{ fontSize:11, fontWeight:700, color:'var(--text-muted)', display:'block', marginBottom:5, textTransform:'uppercase', letterSpacing:'0.08em' }}>
        {label}
      </label>
      {children}
    </div>
  );
}

export function ModalInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      style={{
        width:'100%', padding:'9px 12px', background:'rgba(255,255,255,.06)',
        border:'1px solid rgba(255,255,255,.12)', borderRadius:8, color:'var(--text-primary)',
        fontSize:13, outline:'none', boxSizing:'border-box',
        ...props.style,
      }}
    />
  );
}

export function ModalSelect(props: React.SelectHTMLAttributes<HTMLSelectElement> & { children: React.ReactNode }) {
  return (
    <select
      {...props}
      style={{
        width:'100%', padding:'9px 12px', background:'rgba(255,255,255,.06)',
        border:'1px solid rgba(255,255,255,.12)', borderRadius:8, color:'var(--text-primary)',
        fontSize:13, outline:'none', cursor:'pointer',
        ...props.style,
      }}
    >
      {props.children}
    </select>
  );
}
