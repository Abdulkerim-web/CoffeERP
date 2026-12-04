import { useCallback, useEffect, useState } from 'react';
import api from '../../lib/api';

interface ChapaGatewayStatus {
  configured: boolean;
  mode: 'SANDBOX' | 'LIVE' | 'UNCONFIGURED';
  apiVersion?: 'v1' | 'v2';
  isPublicKeyMistake?: boolean;
  webhookConfigured: boolean;
  currency: string;
  supportedChannels?: string[];
}

interface ChapaTransactionRow {
  id: string;
  txRef: string;
  chapaRef?: string | null;
  amount: number;
  currency: string;
  status: string;
  paymentMethod?: string | null;
  environment: string;
  failureReason?: string | null;
  createdAt: string;
  settledAt?: string | null;
  customer?: { name: string; customerId: string } | null;
  order?: { orderNo: string; status: string } | null;
  receivable?: { invoiceNo: string; status: string } | null;
  payment_transaction?: { paymentNo: string; method: string } | null;
}

export default function ChapaTransactionsTab({ onSettled }: { onSettled: () => void }) {
  const [status, setStatus] = useState<ChapaGatewayStatus | null>(null);
  const [rows, setRows] = useState<ChapaTransactionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifyingRef, setVerifyingRef] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, tRes] = await Promise.all([
        api.get('/payments/chapa/status'),
        api.get('/payments/chapa/transactions', { params: { limit: 50 } }),
      ]);
      setStatus(sRes.data?.data ?? sRes.data ?? null);
      const tData = tRes.data?.data ?? tRes.data;
      setRows(Array.isArray(tData?.transactions) ? tData.transactions : []);
    } catch (err: any) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Failed to load Chapa transactions.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const verifyWithChapa = async (txRef: string) => {
    setVerifyingRef(txRef);
    setBanner(null);
    try {
      const res = await api.post(`/payments/chapa/verify/${encodeURIComponent(txRef)}`);
      const d = res.data?.data ?? res.data;
      if (d?.settled) {
        setBanner({
          type: 'success',
          text: d.alreadySettled
            ? `${txRef} was already verified and posted.`
            : `Verified & settled ${txRef} -> Payment ${d.paymentNo} (Invoice ${d.invoiceNo})!`,
        });
        onSettled();
      } else {
        setBanner({
          type: 'info',
          text: d?.message || `Transaction ${txRef} status: ${d?.status || 'PENDING'}`,
        });
      }
      await load();
    } catch (err: any) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Chapa verification request failed.',
      });
    } finally {
      setVerifyingRef(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Gateway Configuration & Mode Card */}
      <div className="card" style={{ padding: '1.25rem', borderLeft: `4px solid ${status?.configured ? '#10b981' : '#f59e0b'}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
              ⚡ Chapa Online Payment Gateway ({status?.mode || 'LOADING'})
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              Real-time customer checkout settlement (Telebirr, CBE Birr, M-Pesa, Cards) → auto-posts Finance Receivable, Treasury Bank Balance &amp; Sales Commission.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: 16,
                fontSize: 11.5,
                fontWeight: 700,
                background: status?.configured ? 'rgba(16,185,129,0.15)' : 'rgba(245,158,11,0.15)',
                color: status?.configured ? '#10b981' : '#f59e0b',
              }}
            >
              {status?.isPublicKeyMistake
                ? 'PUBLIC KEY DETECTED (USE PRIVATE KEY)'
                : status?.configured
                  ? `${status.mode} (${status.apiVersion?.toUpperCase() || 'V1'}) CONNECTED`
                  : 'AWAITING CHAPA_SECRET_KEY'}
            </span>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: 16,
                fontSize: 11.5,
                fontWeight: 700,
                background: status?.webhookConfigured ? 'rgba(59,130,246,0.15)' : 'rgba(148,163,184,0.14)',
                color: status?.webhookConfigured ? '#60a5fa' : 'var(--text-muted)',
              }}
            >
              {status?.webhookConfigured ? 'Webhook HMAC Active' : 'Webhook Secret Optional (Dev)'}
            </span>
          </div>
        </div>

        {status?.isPublicKeyMistake && (
          <div style={{ marginTop: 12, padding: '10px 14px', borderRadius: 8, background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.4)', fontSize: 12.5, color: '#fca5a5' }}>
            You pasted a <strong>Public Key</strong> into <code>CHAPA_SECRET_KEY</code>. Replace it in Render with your <strong>Private Key</strong> (click copy next to <strong>Private Key</strong> under Chapa Dashboard → API Keys).
          </div>
        )}

        {status && !status.configured && (
          <div style={{ marginTop: 12, padding: '10px 14px', borderRadius: 8, background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.3)', fontSize: 12.5, color: 'var(--text-secondary)' }}>
            To enable free Sandbox testing, add <code>CHAPA_SECRET_KEY=CHASECK_TEST-...</code> and <code>CHAPA_WEBHOOK_SECRET=...</code> in your backend <code>.env</code> / Render Environment Variables, and point Chapa&apos;s webhook URL to <code>https://coffeerp-5uaj.onrender.com/api/v1/payments/chapa/webhook</code>.
          </div>
        )}
      </div>

      {banner && (
        <div
          role="alert"
          style={{
            padding: '10px 14px',
            borderRadius: 8,
            fontSize: 13,
            fontWeight: 600,
            background:
              banner.type === 'success'
                ? 'rgba(16,185,129,0.14)'
                : banner.type === 'error'
                  ? 'rgba(239,68,68,0.14)'
                  : 'rgba(59,130,246,0.14)',
            border: `1px solid ${
              banner.type === 'success'
                ? 'rgba(16,185,129,0.4)'
                : banner.type === 'error'
                  ? 'rgba(239,68,68,0.4)'
                  : 'rgba(59,130,246,0.4)'
            }`,
            color: banner.type === 'success' ? '#6ee7b7' : banner.type === 'error' ? '#fca5a5' : '#93c5fd',
          }}
        >
          {banner.text}
        </div>
      )}

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ color: 'var(--text-primary)' }}>Chapa Online Transactions ({rows.length})</strong>
          <button
            type="button"
            onClick={load}
            style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid var(--border-subtle)', background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 12 }}
          >
            ↻ Refresh
          </button>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)', fontSize: 11.5 }}>
                <th style={{ padding: '10px 14px' }}>Tx Ref</th>
                <th style={{ padding: '10px 14px' }}>Customer</th>
                <th style={{ padding: '10px 14px' }}>Order / Invoice</th>
                <th style={{ padding: '10px 14px' }}>Channel / Env</th>
                <th style={{ padding: '10px 14px', textAlign: 'right' }}>Amount (ETB)</th>
                <th style={{ padding: '10px 14px' }}>Status</th>
                <th style={{ padding: '10px 14px' }}>Ledger Tx</th>
                <th style={{ padding: '10px 14px', textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>
                    Loading Chapa transactions...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>
                    No Chapa online checkout transactions recorded yet.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <td style={{ padding: '10px 14px', fontFamily: 'monospace', color: 'var(--text-primary)', fontWeight: 600 }}>
                      {r.txRef}
                    </td>
                    <td style={{ padding: '10px 14px', color: 'var(--text-secondary)' }}>
                      {r.customer?.name || '—'}
                    </td>
                    <td style={{ padding: '10px 14px', color: 'var(--text-secondary)' }}>
                      <div>{r.order?.orderNo || '—'}</div>
                      {r.receivable?.invoiceNo && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{r.receivable.invoiceNo}</div>}
                    </td>
                    <td style={{ padding: '10px 14px', color: 'var(--text-secondary)' }}>
                      {r.paymentMethod || 'Chapa'} · <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{r.environment}</span>
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {Number(r.amount).toLocaleString()}
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: 12,
                          color: r.status === 'SUCCESS' ? '#10b981' : r.status === 'FAILED' || r.status === 'CANCELLED' ? '#ef4444' : '#f59e0b',
                          background: r.status === 'SUCCESS' ? 'rgba(16,185,129,0.14)' : r.status === 'FAILED' || r.status === 'CANCELLED' ? 'rgba(239,68,68,0.14)' : 'rgba(245,158,11,0.14)',
                        }}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td style={{ padding: '10px 14px', color: '#10b981', fontWeight: 600 }}>
                      {r.payment_transaction?.paymentNo || '—'}
                    </td>
                    <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                      {r.status === 'PENDING' ? (
                        <button
                          type="button"
                          onClick={() => verifyWithChapa(r.txRef)}
                          disabled={verifyingRef === r.txRef}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 6,
                            border: '1px solid rgba(59,130,246,0.45)',
                            background: 'rgba(59,130,246,0.16)',
                            color: '#93c5fd',
                            fontSize: 11.5,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {verifyingRef === r.txRef ? 'Verifying...' : '↻ Verify with Chapa'}
                        </button>
                      ) : (
                        <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {r.settledAt ? new Date(r.settledAt).toLocaleDateString() : 'Closed'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

