export function formatETB(amount: number | string | null | undefined, decimals = 0): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return 'ETB 0';
  return `ETB ${num.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString();
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString();
}

export function timeAgo(value?: string | null): string {
  if (!value) return '';
  const diff = Date.now() - new Date(value).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function getInitials(name?: string | null): string {
  if (!name) return 'U';
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function extractApiError(err: unknown, fallback = 'Something went wrong.'): string {
  const anyErr = err as {
    response?: { data?: { data?: { message?: unknown }; message?: unknown } };
    config?: { baseURL?: string };
    code?: string;
    message?: string;
  };
  const msg =
    anyErr?.response?.data?.data?.message ??
    anyErr?.response?.data?.message ??
    anyErr?.message;
  if (Array.isArray(msg)) return msg.join(', ');

  if (!anyErr?.response) {
    const rawMsg = typeof msg === 'string' ? msg : '';
    const isNetworkIssue =
      anyErr?.code === 'ERR_NETWORK' ||
      anyErr?.code === 'ECONNABORTED' ||
      /network error|timeout/i.test(rawMsg);
    if (isNetworkIssue) {
      const origin = anyErr?.config?.baseURL?.replace(/\/api\/v1\/?$/i, '');
      const target = origin ? ` (${origin})` : '';
      return `Cannot connect to backend server${target}. Ensure backend is running on port 3000 and phone & PC share Wi-Fi, or tap "⚙️ API Server" below.`;
    }
  }

  if (typeof msg === 'string' && msg.trim()) return msg;
  return fallback;
}

