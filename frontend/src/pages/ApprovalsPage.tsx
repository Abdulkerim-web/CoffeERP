import { useState, useEffect, useRef } from 'react';
import api from '../lib/api';

/* ─── Style constants ─────────────────────────────────── */
const th: React.CSSProperties = {
  padding: '0.75rem 1rem',
  textAlign: 'left',
  fontSize: '0.68rem',
  fontWeight: 700,
  color: 'var(--text-muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  borderBottom: '1px solid var(--border-subtle)',
  whiteSpace: 'nowrap',
  background: 'rgba(255,255,255,0.015)',
};
const td: React.CSSProperties = {
  padding: '0.85rem 1rem',
  fontSize: '0.83rem',
  color: 'var(--text-secondary)',
  borderBottom: '1px solid rgba(255,255,255,0.03)',
  verticalAlign: 'middle',
};

/* ─── Type badge config ───────────────────────────────── */
const TYPE_BADGE: Record<string, { bg: string; color: string; label: string }> = {
  ORDER:            { bg: 'rgba(139,92,246,0.18)',  color: '#a78bfa', label: 'ORDER' },
  EXPENSE:          { bg: 'rgba(245,158,11,0.18)',  color: '#fbbf24', label: 'EXPENSE' },
  PURCHASE_REQUEST: { bg: 'rgba(59,130,246,0.18)',  color: '#93c5fd', label: 'PURCHASE' },
  PAYROLL:          { bg: 'rgba(16,185,129,0.18)',  color: '#34d399', label: 'PAYROLL' },
  LEAVE:            { bg: 'rgba(6,182,212,0.18)',   color: '#67e8f9', label: 'LEAVE' },
};

/* ─── Status badge ────────────────────────────────────── */
function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg: string; color: string }> = {
    PENDING:  { bg: 'rgba(245,158,11,0.15)',  color: '#f59e0b' },
    APPROVED: { bg: 'rgba(16,185,129,0.15)',  color: '#10b981' },
    REJECTED: { bg: 'rgba(244,63,94,0.15)',   color: '#f43f5e' },
  };
  const c = map[status] ?? { bg: 'rgba(255,255,255,0.07)', color: '#94a3b8' };
  const dot: Record<string, string> = { PENDING: '⏳', APPROVED: '✅', REJECTED: '❌' };
  return (
    <span style={{ padding: '3px 10px', borderRadius: 99, fontSize: 10, fontWeight: 700, background: c.bg, color: c.color, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      {dot[status] ?? '•'} {status}
    </span>
  );
}

/* ─── Reject modal ────────────────────────────────────── */
function RejectModal({ onClose, onConfirm, loading }: { onClose: () => void; onConfirm: (reason: string) => void; loading: boolean }) {
  const [reason, setReason] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
      onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.70)', backdropFilter: 'blur(8px)' }} />
      <div style={{
        position: 'relative', width: '100%', maxWidth: 440,
        background: 'linear-gradient(145deg,#1c1232 0%,#13111f 100%)',
        border: '1px solid rgba(244,63,94,0.3)', borderRadius: 16,
        boxShadow: '0 32px 80px rgba(0,0,0,0.65), 0 0 0 1px rgba(244,63,94,0.1)',
        animation: 'modalIn .18s ease',
      }}>
        <style>{`@keyframes modalIn { from { opacity:0; transform:scale(.95) translateY(10px); } to { opacity:1; transform:scale(1) translateY(0); } }`}</style>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.2rem 1.5rem', borderBottom: '1px solid rgba(244,63,94,0.15)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 20 }}>❌</span>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#f1f5f9' }}>Reject Request</h2>
          </div>
          <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, color: '#64748b', width: 30, height: 30, cursor: 'pointer', fontSize: 15, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
        </div>
        <div style={{ padding: '1.5rem' }}>
          <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#64748b', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Rejection Reason *
          </label>
          <textarea
            ref={ref}
            value={reason}
            onChange={e => setReason(e.target.value)}
            rows={4}
            placeholder="Please provide a reason for rejection..."
            style={{ width: '100%', padding: '10px 12px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(244,63,94,0.25)', borderRadius: 8, color: '#e2e8f0', fontSize: 13, outline: 'none', resize: 'vertical', boxSizing: 'border-box', fontFamily: 'inherit', transition: 'border .15s' }}
            onFocus={e => { e.target.style.borderColor = '#f43f5e'; e.target.style.boxShadow = '0 0 0 3px rgba(244,63,94,0.12)'; }}
            onBlur={e => { e.target.style.borderColor = 'rgba(244,63,94,0.25)'; e.target.style.boxShadow = 'none'; }}
          />
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16, paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
            <button onClick={onClose} style={{ padding: '9px 20px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#94a3b8', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
            <button
              disabled={!reason.trim() || loading}
              onClick={() => reason.trim() && onConfirm(reason.trim())}
              style={{ padding: '9px 22px', background: !reason.trim() || loading ? 'rgba(244,63,94,0.3)' : 'linear-gradient(135deg,#f43f5e,#e11d48)', border: 'none', borderRadius: 8, color: '#fff', fontSize: 13, fontWeight: 700, cursor: !reason.trim() || loading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
              {loading && <span style={{ width: 13, height: 13, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', display: 'inline-block', animation: 'spin .6s linear infinite' }} />}
              {loading ? 'Rejecting…' : '❌ Reject'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Timeline row ────────────────────────────────────── */
function TimelineRow({ item }: { item: any }) {
  const steps: { label: string; role: string; time: string | null; color: string; icon: string }[] = [
    { label: item.requestedBy?.name || 'Unknown', role: 'Requested', time: item.createdAt, color: '#6366f1', icon: '👤' },
    { label: 'Pending Review', role: 'Awaiting Approval', time: null, color: '#f59e0b', icon: '⏳' },
    ...(item.status !== 'PENDING'
      ? [{ label: item.actionedBy?.name || 'System', role: item.status === 'APPROVED' ? 'Approved' : 'Rejected', time: item.actionedAt, color: item.status === 'APPROVED' ? '#10b981' : '#f43f5e', icon: item.status === 'APPROVED' ? '✅' : '❌' }]
      : []),
  ];

  return (
    <tr style={{ background: 'rgba(99,102,241,0.04)' }}>
      <td colSpan={9} style={{ padding: '1.1rem 1.5rem', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0 }}>
          {steps.map((step, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center' }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 110 }}>
                <div style={{ width: 36, height: 36, borderRadius: '50%', background: step.color + '22', border: `2px solid ${step.color}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>{step.icon}</div>
                <span style={{ fontSize: 11, fontWeight: 700, color: step.color }}>{step.role}</span>
                <span style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>{step.label}</span>
                {step.time && <span style={{ fontSize: 9.5, color: '#4a5070' }}>{new Date(step.time).toLocaleDateString()} {new Date(step.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
              </div>
              {i < steps.length - 1 && (
                <div style={{ width: 50, height: 2, background: `linear-gradient(90deg, ${steps[i].color}, ${steps[i + 1].color})`, margin: '0 4px', marginBottom: 28, opacity: 0.5, flexShrink: 0 }} />
              )}
            </div>
          ))}
          {item.comments && (
            <div style={{ marginLeft: 24, padding: '8px 14px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, maxWidth: 300 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: '#64748b', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Comments</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>"{item.comments}"</div>
            </div>
          )}
        </div>
      </td>
    </tr>
  );
}

/* ─── Main page ───────────────────────────────────────── */
type FilterTab = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';

export default function ApprovalsPage() {
  const [data, setData]           = useState<any[]>([]);
  const [loading, setLoading]     = useState(true);
  const [tab, setTab]             = useState<FilterTab>('PENDING');
  const [acting, setActing]       = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<any | null>(null);
  const [expanded, setExpanded]   = useState<Set<string>>(new Set());

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const r = await api.get('/approvals');
      setData(Array.isArray(r.data?.data) ? r.data.data : []);
    } catch { setData([]); }
    finally { setLoading(false); }
  }

  async function handleApprove(id: string) {
    setActing(id + 'approve');
    try {
      await api.put(`/approvals/${id}/approve`, { approved: true, comments: 'Approved' });
      await load();
    } catch (err: any) { alert(err?.response?.data?.message ?? 'Approval failed'); }
    finally { setActing(null); }
  }

  async function handleReject(id: string, reason: string) {
    setActing(id + 'reject');
    try {
      await api.put(`/approvals/${id}/reject`, { approved: false, comments: reason });
      setRejectTarget(null);
      await load();
    } catch (err: any) { alert(err?.response?.data?.message ?? 'Rejection failed'); }
    finally { setActing(null); }
  }

  function toggleExpand(id: string) {
    setExpanded(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  const counts = {
    total:    data.length,
    pending:  data.filter(a => a.status === 'PENDING').length,
    approved: data.filter(a => a.status === 'APPROVED').length,
    rejected: data.filter(a => a.status === 'REJECTED').length,
  };

  const filtered = tab === 'ALL' ? data : data.filter(a => a.status === tab);

  const statCards = [
    { label: 'Total Requests', value: counts.total,    icon: '📋', color: '#6366f1', bg: 'rgba(99,102,241,0.08)',  key: 'ALL' as FilterTab },
    { label: 'Pending',        value: counts.pending,  icon: '⏳', color: '#f59e0b', bg: 'rgba(245,158,11,0.08)', key: 'PENDING' as FilterTab },
    { label: 'Approved',       value: counts.approved, icon: '✅', color: '#10b981', bg: 'rgba(16,185,129,0.08)', key: 'APPROVED' as FilterTab },
    { label: 'Rejected',       value: counts.rejected, icon: '❌', color: '#f43f5e', bg: 'rgba(244,63,94,0.08)',  key: 'REJECTED' as FilterTab },
  ];

  const TABS: { key: FilterTab; label: string; count: number }[] = [
    { key: 'ALL',      label: '📋 All',      count: counts.total },
    { key: 'PENDING',  label: '⏳ Pending',  count: counts.pending },
    { key: 'APPROVED', label: '✅ Approved', count: counts.approved },
    { key: 'REJECTED', label: '❌ Rejected', count: counts.rejected },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        .appr-tab-btn { transition: all .15s; }
        .appr-tab-btn:hover { color: #e2e8f0 !important; }
        .appr-action-btn { transition: transform .15s, box-shadow .15s; }
        .appr-action-btn:hover:not(:disabled) { transform: translateY(-1px); }
        .stat-card { transition: transform .15s, box-shadow .15s; }
        .stat-card:hover { transform: translateY(-2px); }
      `}</style>

      {/* ── Header ── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.02em' }}>
            ✅ Approvals
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '5px 0 0' }}>
            {counts.pending > 0
              ? <><span style={{ color: '#f59e0b', fontWeight: 700 }}>{counts.pending} pending</span> approval{counts.pending !== 1 ? 's' : ''} require your attention</>
              : 'All caught up — no pending approvals'}
            {' · '}{counts.total} total
          </p>
        </div>
        <button
          onClick={load}
          style={{ padding: '8px 18px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: 'var(--text-secondary)', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
          ↺ Refresh
        </button>
      </div>

      {/* ── Stat cards ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px,1fr))', gap: 14 }}>
        {statCards.map(card => (
          <div
            key={card.key}
            className="card stat-card"
            onClick={() => setTab(card.key)}
            style={{
              padding: '1.25rem',
              borderTop: `3px solid ${card.color}`,
              cursor: 'pointer',
              position: 'relative',
              overflow: 'hidden',
              ...(tab === card.key ? { boxShadow: `0 0 0 1px ${card.color}44, 0 8px 24px rgba(0,0,0,0.3)` } : {}),
            }}>
            <div style={{ position: 'absolute', top: 0, right: 0, width: 70, height: 70, background: card.bg, borderRadius: '0 0 0 70px', opacity: 0.8 }} />
            <div style={{ fontSize: 24, marginBottom: 8, position: 'relative' }}>{card.icon}</div>
            <div style={{ fontSize: 34, fontWeight: 900, color: card.color, letterSpacing: '-0.03em', lineHeight: 1, position: 'relative' }}>{card.value}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginTop: 6 }}>{card.label}</div>
            {tab === card.key && (
              <div style={{ marginTop: 6, fontSize: 9, fontWeight: 700, color: card.color, textTransform: 'uppercase', letterSpacing: '0.08em' }}>● Active filter</div>
            )}
          </div>
        ))}
      </div>

      {/* ── Filter tabs ── */}
      <div style={{ display: 'flex', gap: 4, background: 'rgba(255,255,255,0.03)', padding: 4, borderRadius: 10, width: 'fit-content', border: '1px solid rgba(255,255,255,0.06)' }}>
        {TABS.map(t => (
          <button
            key={t.key}
            className="appr-tab-btn"
            onClick={() => setTab(t.key)}
            style={{
              padding: '7px 15px', borderRadius: 7, border: 'none', fontSize: 12, fontWeight: 700, cursor: 'pointer',
              background: tab === t.key ? 'linear-gradient(135deg,#6366f1,#8b5cf6)' : 'transparent',
              color: tab === t.key ? '#fff' : '#64748b',
              boxShadow: tab === t.key ? '0 4px 12px rgba(99,102,241,0.3)' : 'none',
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
            {t.label}
            <span style={{
              minWidth: 18, height: 18, borderRadius: 99, fontSize: 9.5, fontWeight: 700, padding: '0 5px',
              background: tab === t.key ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.08)',
              color: tab === t.key ? '#fff' : '#64748b',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            }}>{t.count}</span>
          </button>
        ))}
      </div>

      {/* ── Table ── */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          {loading ? (
            <div style={{ padding: '4rem', textAlign: 'center' }}>
              <div style={{ width: 36, height: 36, border: '3px solid rgba(255,255,255,0.08)', borderTopColor: '#6366f1', borderRadius: '50%', animation: 'spin .65s linear infinite', margin: '0 auto 16px' }} />
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Loading approvals…</div>
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: '5rem', textAlign: 'center' }}>
              <div style={{ fontSize: 52, marginBottom: 16, opacity: 0.5 }}>
                {tab === 'PENDING' ? '🎉' : tab === 'APPROVED' ? '✅' : tab === 'REJECTED' ? '❌' : '📋'}
              </div>
              <div style={{ color: 'var(--text-primary)', fontWeight: 700, fontSize: 15 }}>
                {tab === 'PENDING' ? 'All caught up!' : `No ${tab.toLowerCase()} approvals`}
              </div>
              <div style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 6 }}>
                {tab === 'PENDING' ? 'No pending approvals at the moment.' : `No ${tab.toLowerCase()} requests found.`}
              </div>
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['', 'Request No', 'Title', 'Type', 'Requested By', 'Date', 'Status', 'Comments', 'Actions'].map(h => (
                    <th key={h} style={th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((item: any) => {
                  const typeCfg = TYPE_BADGE[item.entityType] ?? { bg: 'rgba(255,255,255,0.08)', color: '#94a3b8', label: item.entityType ?? '—' };
                  const isExpanded = expanded.has(item.id);
                  const isPending  = item.status === 'PENDING';
                  const isActingApprove = acting === item.id + 'approve';
                  const isActingReject  = acting === item.id + 'reject';

                  return [
                    <tr
                      key={item.id}
                      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.025)'; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}>
                      {/* Expand toggle */}
                      <td style={{ ...td, width: 40, padding: '0.85rem 0.6rem 0.85rem 1rem' }}>
                        <button
                          onClick={() => toggleExpand(item.id)}
                          style={{ width: 22, height: 22, borderRadius: 6, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', color: '#64748b', cursor: 'pointer', fontSize: 11, display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'transform .2s', transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)' }}>
                          ›
                        </button>
                      </td>
                      {/* Request No */}
                      <td style={{ ...td, color: '#6366f1', fontWeight: 700, fontSize: '0.75rem', letterSpacing: '0.03em' }}>
                        #{(item.requestNo || item.id?.slice(0, 8) || '').toUpperCase()}
                      </td>
                      {/* Title */}
                      <td style={{ ...td, color: 'var(--text-primary)', fontWeight: 600 }}>
                        <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 180 }}>{item.title || item.description || '—'}</div>
                      </td>
                      {/* Type badge */}
                      <td style={td}>
                        <span style={{ padding: '3px 9px', borderRadius: 99, fontSize: 10, fontWeight: 700, background: typeCfg.bg, color: typeCfg.color, whiteSpace: 'nowrap' }}>
                          {typeCfg.label}
                        </span>
                      </td>
                      {/* Requested By */}
                      <td style={td}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ width: 26, height: 26, borderRadius: '50%', background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                            {(item.requestedBy?.name || 'U')[0].toUpperCase()}
                          </div>
                          <span style={{ fontSize: '0.82rem' }}>{item.requestedBy?.name || '—'}</span>
                        </div>
                      </td>
                      {/* Date */}
                      <td style={{ ...td, fontSize: '0.75rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
                      </td>
                      {/* Status */}
                      <td style={td}><StatusBadge status={item.status} /></td>
                      {/* Comments */}
                      <td style={{ ...td, maxWidth: 180 }}>
                        {item.comments
                          ? <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>"{String(item.comments).slice(0, 60)}{item.comments.length > 60 ? '…' : ''}"</span>
                          : <span style={{ color: '#3a4060', fontSize: 12 }}>—</span>}
                      </td>
                      {/* Actions */}
                      <td style={{ ...td, whiteSpace: 'nowrap' }}>
                        {isPending ? (
                          <div style={{ display: 'flex', gap: 7 }}>
                            <button
                              className="appr-action-btn"
                              disabled={!!acting}
                              onClick={() => handleApprove(item.id)}
                              style={{ padding: '5px 13px', background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.4)', borderRadius: 7, color: '#10b981', fontSize: 11, fontWeight: 700, cursor: acting ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: 5, opacity: acting && !isActingApprove ? 0.5 : 1 }}>
                              {isActingApprove
                                ? <><span style={{ width: 11, height: 11, border: '2px solid rgba(16,185,129,0.3)', borderTopColor: '#10b981', borderRadius: '50%', display: 'inline-block', animation: 'spin .6s linear infinite' }} /> Approving…</>
                                : <>✅ Approve</>}
                            </button>
                            <button
                              className="appr-action-btn"
                              disabled={!!acting}
                              onClick={() => setRejectTarget(item)}
                              style={{ padding: '5px 13px', background: 'rgba(244,63,94,0.10)', border: '1px solid rgba(244,63,94,0.35)', borderRadius: 7, color: '#f43f5e', fontSize: 11, fontWeight: 700, cursor: acting ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: 5, opacity: acting && !isActingReject ? 0.5 : 1 }}>
                              {isActingReject
                                ? <><span style={{ width: 11, height: 11, border: '2px solid rgba(244,63,94,0.3)', borderTopColor: '#f43f5e', borderRadius: '50%', display: 'inline-block', animation: 'spin .6s linear infinite' }} /> Rejecting…</>
                                : <>❌ Reject</>}
                            </button>
                          </div>
                        ) : (
                          <div style={{ fontSize: '0.75rem' }}>
                            <span style={{ color: item.status === 'APPROVED' ? '#10b981' : '#f43f5e' }}>
                              {item.status === 'APPROVED' ? '✅' : '❌'} {item.status.charAt(0) + item.status.slice(1).toLowerCase()}
                            </span>
                            {item.actionedAt && <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem', marginTop: 2 }}>{new Date(item.actionedAt).toLocaleDateString()}</div>}
                          </div>
                        )}
                      </td>
                    </tr>,
                    isExpanded && <TimelineRow key={item.id + '_tl'} item={item} />,
                  ];
                })}
              </tbody>
            </table>
          )}
        </div>
        {!loading && filtered.length > 0 && (
          <div style={{ padding: '0.75rem 1.25rem', borderTop: '1px solid rgba(255,255,255,0.04)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(255,255,255,0.01)' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Showing <strong style={{ color: 'var(--text-secondary)' }}>{filtered.length}</strong> of <strong style={{ color: 'var(--text-secondary)' }}>{counts.total}</strong> requests
            </span>
            <span style={{ fontSize: 11, color: '#3a4060' }}>Click › to expand approval timeline</span>
          </div>
        )}
      </div>

      {/* ── Reject modal ── */}
      {rejectTarget && (
        <RejectModal
          onClose={() => setRejectTarget(null)}
          onConfirm={reason => handleReject(rejectTarget.id, reason)}
          loading={acting === rejectTarget.id + 'reject'}
        />
      )}
    </div>
  );
}
