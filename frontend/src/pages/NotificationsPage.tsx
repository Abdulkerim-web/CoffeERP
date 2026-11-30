import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';
import {
  NOTIF_TYPE_CONFIG,
  getNotificationOutcomeBadge,
  getNotificationTargetRoute,
} from '../lib/notificationNav';

const typeConfig = NOTIF_TYPE_CONFIG;

const PRIORITY_STYLE: Record<string, { label: string; color: string; bg: string }> = {
  CRITICAL: { label: 'CRITICAL', color: '#ef4444', bg: 'rgba(239,68,68,0.16)' },
  HIGH: { label: 'HIGH', color: '#f59e0b', bg: 'rgba(245,158,11,0.16)' },
  MEDIUM: { label: 'MEDIUM', color: '#3b82f6', bg: 'rgba(59,130,246,0.14)' },
  LOW: { label: 'LOW', color: '#94a3b8', bg: 'rgba(148,163,184,0.14)' },
};

type ViewFilter = 'all' | 'unread' | 'read' | 'action_required' | 'urgent';

function derivePriority(n: any): 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' {
  if (n.priority && PRIORITY_STYLE[n.priority]) return n.priority;
  const text = `${n.title || ''} ${n.message || ''}`.toLowerCase();
  if (text.includes('failed') || text.includes('zero stock') || text.includes('critical')) return 'CRITICAL';
  if (
    n.actionRequired ||
    n.type === 'APPROVAL' ||
    n.type === 'STOCK_ALERT' ||
    text.includes('approval required') ||
    text.includes('rejected')
  ) {
    return 'HIGH';
  }
  if (n.type === 'GENERAL' || text.includes('completed')) return 'LOW';
  return 'MEDIUM';
}

function isActionRequired(n: any): boolean {
  if (typeof n.actionRequired === 'boolean') return n.actionRequired;
  const text = `${n.title || ''} ${n.message || ''}`.toLowerCase();
  return (
    text.includes('approval required') ||
    text.includes('awaiting') ||
    text.includes('action required') ||
    text.includes('resubmitted') ||
    text.includes('failed')
  );
}

export default function NotificationsPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [data, setData] = useState<any[]>([]);
  const [totalUnread, setTotalUnread] = useState(0);
  const [countByType, setCountByType] = useState<Record<string, number>>({});
  const [loading, setLoad] = useState(true);
  const [filter, setFilter] = useState<ViewFilter>('all');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    load();
  }, [typeFilter, priorityFilter, page]);

  const notifySidebarUpdated = () => {
    window.dispatchEvent(new Event('notifications:updated'));
  };

  async function load() {
    setLoad(true);
    try {
      const params: Record<string, any> = { page, limit: 30 };
      if (typeFilter) params.type = typeFilter;
      if (priorityFilter) params.priority = priorityFilter;
      if (searchTerm.trim()) params.search = searchTerm.trim();

      const [notifRes, countRes, unreadRes] = await Promise.all([
        api.get('/notifications', { params }),
        api.get('/notifications/count-by-type'),
        api.get('/notifications/count'),
      ]);

      const list = Array.isArray(notifRes.data?.data)
        ? notifRes.data.data
        : (notifRes.data?.data?.data ?? []);
      setData(list);
      setTotalPages(Math.max(1, Number(notifRes.data?.meta?.totalPages || 1)));
      setCountByType(countRes.data?.data || {});
      setTotalUnread(Number(unreadRes.data?.data?.count ?? list.filter((n: any) => !n.isRead).length));
    } catch {
      setData([]);
      setCountByType({});
    } finally {
      setLoad(false);
    }
  }

  async function markRead(id: string) {
    try {
      await api.put(`/notifications/${id}/read`);
      await load();
      notifySidebarUpdated();
    } catch {}
  }

  async function markUnread(id: string) {
    try {
      await api.put(`/notifications/${id}/unread`);
      await load();
      notifySidebarUpdated();
    } catch {}
  }

  async function markAllRead() {
    const params = typeFilter ? { type: typeFilter } : {};
    try {
      await api.put('/notifications/read-all', {}, { params });
      await load();
      notifySidebarUpdated();
    } catch {}
  }

  async function deleteRead() {
    if (!confirm('Delete all read notifications?')) return;
    try {
      await api.delete('/notifications/read');
      await load();
      notifySidebarUpdated();
    } catch {}
  }

  async function deleteAll() {
    if (!confirm('Delete ALL notifications? This cannot be undone.')) return;
    try {
      await api.delete('/notifications/all');
      await load();
      notifySidebarUpdated();
    } catch {}
  }

  const enriched = useMemo(
    () =>
      data.map((n) => ({
        ...n,
        _priority: derivePriority(n),
        _actionRequired: isActionRequired(n),
      })),
    [data],
  );

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return enriched.filter((n) => {
      if (filter === 'unread' && n.isRead) return false;
      if (filter === 'read' && !n.isRead) return false;
      if (filter === 'action_required' && (!n._actionRequired || n.isRead)) return false;
      if (filter === 'urgent' && n._priority !== 'CRITICAL' && n._priority !== 'HIGH') return false;
      if (priorityFilter && n._priority !== priorityFilter) return false;
      if (q) {
        const hay = `${n.title || ''} ${n.message || ''} ${n.category || ''} ${n.type || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enriched, filter, priorityFilter, searchTerm]);

  const unreadInPage = enriched.filter((n) => !n.isRead).length;
  const actionRequiredCount = enriched.filter((n) => n._actionRequired && !n.isRead).length;
  const urgentCount = enriched.filter((n) => (n._priority === 'CRITICAL' || n._priority === 'HIGH') && !n.isRead).length;

  function timeAgo(d: string) {
    const diff = Date.now() - new Date(d).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
            🔔 Notification Center
            {totalUnread > 0 && (
              <span
                style={{
                  marginLeft: 10,
                  padding: '2px 9px',
                  borderRadius: 20,
                  background: '#ef4444',
                  color: '#fff',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                {totalUnread} unread
              </span>
            )}
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', margin: '4px 0 0' }}>
            {data.length} shown · {totalUnread} total unread · {actionRequiredCount} requiring action
            {typeFilter && ` · ${typeFilter}`}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {totalUnread > 0 && (
            <button
              onClick={markAllRead}
              style={{
                padding: '7px 14px',
                borderRadius: 8,
                border: '1px solid #10b981',
                background: 'rgba(16,185,129,.12)',
                color: '#10b981',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              ✓ Mark {typeFilter ? 'filtered' : 'all'} read
            </button>
          )}
          {data.length > 0 && (
            <>
              <button
                onClick={deleteRead}
                style={{
                  padding: '7px 14px',
                  borderRadius: 8,
                  border: '1px solid #f59e0b',
                  background: 'rgba(245,158,11,.12)',
                  color: '#f59e0b',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                🗑️ Delete read
              </button>
              <button
                onClick={deleteAll}
                style={{
                  padding: '7px 14px',
                  borderRadius: 8,
                  border: '1px solid #ef4444',
                  background: 'rgba(239,68,68,.12)',
                  color: '#ef4444',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                🗑️ Delete all
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPI Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
        {[
          ['Unread', totalUnread, '📬', '#ef4444'],
          ['Action Required', actionRequiredCount, '⚡', '#f59e0b'],
          ['Critical / High Unread', urgentCount, '🚨', '#ec4899'],
          ['Read (Loaded)', data.length - unreadInPage, '✅', '#10b981'],
        ].map(([l, v, i, c]) => (
          <div key={l as string} className="card" style={{ padding: '0.95rem', textAlign: 'center', borderTop: `3px solid ${c}` }}>
            <div style={{ fontSize: 18, marginBottom: 4 }}>{i}</div>
            <div style={{ fontSize: 22, fontWeight: 900, color: 'var(--text-primary)' }}>{v}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>{l}</div>
          </div>
        ))}
      </div>

      {/* Filters & Search Bar */}
      <div className="card" style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(
              [
                { id: 'all', label: `All (${data.length})` },
                { id: 'unread', label: `Unread (${unreadInPage})` },
                { id: 'action_required', label: `Action Required (${actionRequiredCount})` },
                { id: 'urgent', label: `Critical & High` },
                { id: 'read', label: `Read` },
              ] as { id: ViewFilter; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                style={{
                  padding: '6px 13px',
                  borderRadius: 8,
                  border: '1px solid',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  borderColor: filter === f.id ? '#6366f1' : 'rgba(255,255,255,.1)',
                  background: filter === f.id ? 'rgba(99,102,241,.16)' : 'transparent',
                  color: filter === f.id ? '#a5b4fc' : 'var(--text-muted)',
                }}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              className="portal-select"
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value);
                setPage(1);
              }}
              style={{ width: 'auto', padding: '6px 10px', fontSize: 12 }}
            >
              <option value="">All Priorities</option>
              <option value="CRITICAL">CRITICAL</option>
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
            </select>

            <input
              type="text"
              className="portal-input"
              placeholder="Search title, reference, message..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ width: 'min(100%, 240px)', padding: '6px 10px', fontSize: 12 }}
            />
          </div>
        </div>

        {/* Type Filter */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginRight: 4 }}>Module / Type:</span>
          <button
            onClick={() => {
              setTypeFilter('');
              setPage(1);
            }}
            style={{
              padding: '4px 10px',
              borderRadius: 20,
              border: '1px solid',
              fontSize: 11,
              fontWeight: 700,
              cursor: 'pointer',
              borderColor: !typeFilter ? '#6366f1' : 'rgba(255,255,255,.1)',
              background: !typeFilter ? 'rgba(99,102,241,.15)' : 'transparent',
              color: !typeFilter ? '#a5b4fc' : 'var(--text-muted)',
            }}
          >
            All ({Object.values(countByType).reduce((a, b) => a + b, 0)})
          </button>
          {Object.entries(countByType).map(([type, count]) => {
            const cfg = typeConfig[type] || typeConfig['GENERAL'];
            return (
              <button
                key={type}
                onClick={() => {
                  setTypeFilter(type);
                  setPage(1);
                }}
                style={{
                  padding: '4px 10px',
                  borderRadius: 20,
                  border: '1px solid',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer',
                  borderColor: typeFilter === type ? cfg.color : 'rgba(255,255,255,.1)',
                  background: typeFilter === type ? cfg.bg : 'transparent',
                  color: typeFilter === type ? cfg.color : 'var(--text-muted)',
                }}
              >
                {cfg.icon} {type} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Notification list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {loading ? (
          <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            Loading notifications...
          </div>
        ) : filtered.length === 0 ? (
          <div className="card" style={{ padding: '4rem', textAlign: 'center' }}>
            <div style={{ fontSize: 44, marginBottom: 12 }}>🔔</div>
            <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>All caught up!</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>No notifications match the selected filters.</div>
          </div>
        ) : (
          filtered.map((n: any) => {
            const cfg = typeConfig[n.type] || typeConfig['GENERAL'];
            const pStyle = PRIORITY_STYLE[n._priority] || PRIORITY_STYLE.MEDIUM;
            const outcome = getNotificationOutcomeBadge(n);
            const targetRoute = getNotificationTargetRoute(n, user?.role);

            const handleOpen = async () => {
              if (!n.isRead) await markRead(n.id);
              if (targetRoute) navigate(targetRoute);
            };

            return (
              <div
                key={n.id}
                onClick={handleOpen}
                style={{
                  padding: '1rem 1.2rem',
                  borderRadius: 12,
                  cursor: targetRoute || !n.isRead ? 'pointer' : 'default',
                  background: n.isRead ? 'rgba(255,255,255,0.025)' : 'rgba(99,102,241,0.08)',
                  border: `1px solid ${
                    !n.isRead && n._priority === 'CRITICAL'
                      ? 'rgba(239,68,68,0.45)'
                      : !n.isRead
                        ? 'rgba(99,102,241,0.35)'
                        : 'rgba(255,255,255,0.06)'
                  }`,
                  display: 'flex',
                  alignItems: 'flex-start',
                  flexWrap: 'wrap',
                  gap: 14,
                  transition: 'all 0.18s',
                }}
              >
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 11,
                    background: cfg.bg,
                    border: `1px solid ${cfg.color}33`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 19,
                    flexShrink: 0,
                  }}
                >
                  {cfg.icon}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 4, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: n.isRead ? 600 : 800, color: 'var(--text-primary)', fontSize: 14 }}>
                      {n.title}
                    </span>
                    <span
                      style={{
                        padding: '2px 7px',
                        borderRadius: 12,
                        background: pStyle.bg,
                        color: pStyle.color,
                        fontSize: 10,
                        fontWeight: 800,
                      }}
                    >
                      {pStyle.label}
                    </span>
                    {n._actionRequired && !n.isRead && (
                      <span
                        style={{
                          padding: '2px 7px',
                          borderRadius: 12,
                          background: 'rgba(245,158,11,0.16)',
                          color: '#f59e0b',
                          fontSize: 10,
                          fontWeight: 800,
                        }}
                      >
                        ACTION REQUIRED
                      </span>
                    )}
                    <span style={{ padding: '2px 7px', borderRadius: 12, background: cfg.bg, color: cfg.color, fontSize: 10, fontWeight: 700 }}>
                      {n.category || n.type}
                    </span>
                    {outcome && (
                      <span style={{ padding: '2px 7px', borderRadius: 12, background: outcome.bg, color: outcome.color, fontSize: 10, fontWeight: 700 }}>
                        {outcome.label}
                      </span>
                    )}
                    {!n.isRead && <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#6366f1', flexShrink: 0 }} />}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.5 }}>{n.message}</div>
                </div>

                <div
                  style={{
                    fontSize: 11,
                    color: 'var(--text-muted)',
                    flexShrink: 0,
                    textAlign: 'right',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-end',
                    gap: 6,
                  }}
                >
                  <div title={new Date(n.createdAt).toLocaleString()}>{timeAgo(n.createdAt)}</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (n.isRead) markUnread(n.id);
                        else markRead(n.id);
                      }}
                      style={{
                        padding: '3px 8px',
                        borderRadius: 6,
                        border: '1px solid var(--border-subtle)',
                        background: 'transparent',
                        color: 'var(--text-secondary)',
                        fontSize: 10,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {n.isRead ? 'Mark Unread' : 'Mark Read'}
                    </button>
                    {targetRoute && (
                      <span style={{ padding: '3px 6px', fontSize: 10, color: '#10b981', fontWeight: 700 }}>
                        Open →
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            style={{
              padding: '6px 12px',
              borderRadius: 7,
              border: '1px solid var(--border-subtle)',
              background: 'transparent',
              color: 'var(--text-primary)',
              cursor: page <= 1 ? 'not-allowed' : 'pointer',
              opacity: page <= 1 ? 0.5 : 1,
            }}
          >
            ← Prev
          </button>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            style={{
              padding: '6px 12px',
              borderRadius: 7,
              border: '1px solid var(--border-subtle)',
              background: 'transparent',
              color: 'var(--text-primary)',
              cursor: page >= totalPages ? 'not-allowed' : 'pointer',
              opacity: page >= totalPages ? 0.5 : 1,
            }}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
