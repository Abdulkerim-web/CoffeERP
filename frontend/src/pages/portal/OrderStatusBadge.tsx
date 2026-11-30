const STATUS_MAP: Record<string, { bg: string; color: string; border: string; label?: string }> = {
  DRAFT: { bg: 'rgba(148,163,184,0.14)', color: '#cbd5e1', border: 'rgba(148,163,184,0.28)' },
  PENDING_APPROVAL: { bg: 'rgba(245,158,11,0.16)', color: '#fbbf24', border: 'rgba(245,158,11,0.35)' },
  APPROVED: { bg: 'rgba(59,130,246,0.16)', color: '#93c5fd', border: 'rgba(59,130,246,0.35)' },
  CONFIRMED: { bg: 'rgba(99,102,241,0.18)', color: '#a5b4fc', border: 'rgba(99,102,241,0.38)' },
  RESERVED: { bg: 'rgba(139,92,246,0.18)', color: '#c4b5fd', border: 'rgba(139,92,246,0.38)' },
  IN_PRODUCTION: { bg: 'rgba(249,115,22,0.18)', color: '#fdba74', border: 'rgba(249,115,22,0.38)' },
  PACKED: { bg: 'rgba(20,184,166,0.18)', color: '#5eead4', border: 'rgba(20,184,166,0.38)' },
  PARTIALLY_FULFILLED: { bg: 'rgba(234,179,8,0.16)', color: '#fde047', border: 'rgba(234,179,8,0.35)' },
  OUT_FOR_DELIVERY: { bg: 'rgba(6,182,212,0.18)', color: '#67e8f9', border: 'rgba(6,182,212,0.38)' },
  DELIVERED: { bg: 'rgba(16,185,129,0.18)', color: '#6ee7b7', border: 'rgba(16,185,129,0.4)' },
  FULFILLED: { bg: 'rgba(16,185,129,0.2)', color: '#34d399', border: 'rgba(16,185,129,0.42)' },
  PAID: { bg: 'rgba(34,197,94,0.2)', color: '#86efac', border: 'rgba(34,197,94,0.42)' },
  REJECTED: { bg: 'rgba(239,68,68,0.18)', color: '#fca5a5', border: 'rgba(239,68,68,0.38)' },
  CANCELLED: { bg: 'rgba(148,163,184,0.14)', color: '#94a3b8', border: 'rgba(148,163,184,0.28)' },
};

export default function OrderStatusBadge({ status }: { status: string }) {
  const c = STATUS_MAP[status] ?? {
    bg: 'rgba(148,163,184,0.14)',
    color: '#cbd5e1',
    border: 'rgba(148,163,184,0.28)',
  };

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        background: c.bg,
        color: c.color,
        border: `1px solid ${c.border}`,
        borderRadius: 999,
        padding: '3px 10px',
        fontSize: 11.5,
        fontWeight: 700,
        whiteSpace: 'nowrap',
        letterSpacing: '0.02em',
      }}
    >
      {status?.replace(/_/g, ' ') || 'UNKNOWN'}
    </span>
  );
}
