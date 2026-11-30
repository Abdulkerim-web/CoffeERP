import { useState, useEffect, FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../lib/api';

interface StatusResult {
  referenceNo: string;
  status: 'PENDING' | 'APPROVED' | 'DENIED';
  businessName: string;
  contactName: string;
  submittedAt: string;
  reviewedAt?: string | null;
}

export default function RegistrationStatusPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [refInput, setRefInput] = useState(searchParams.get('ref') || '');
  const [emailInput, setEmailInput] = useState('');
  const [tokenParam, setTokenParam] = useState(searchParams.get('token') || '');

  const [result, setResult] = useState<StatusResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const urlRef = searchParams.get('ref');
    const urlToken = searchParams.get('token');

    if (urlRef && urlToken) {
      setRefInput(urlRef);
      setTokenParam(urlToken);
      fetchStatus(urlRef, urlToken, undefined);
      return;
    }

    // Fallback to last submitted application stored locally
    const saved = localStorage.getItem('flavor_last_registration');
    if (saved && !urlRef) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.ref && parsed.token) {
          setRefInput(parsed.ref);
          setTokenParam(parsed.token);
          fetchStatus(parsed.ref, parsed.token, undefined);
        }
      } catch {
        // ignore invalid storage
      }
    }
  }, []);

  async function fetchStatus(ref: string, token?: string, email?: string) {
    if (!ref.trim()) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ ref: ref.trim() });
      if (token) params.set('token', token.trim());
      if (email) params.set('email', email.trim().toLowerCase());

      const res = await api.get(`/customer-registrations/status?${params.toString()}`);
      const data = res.data?.data ?? res.data;
      setResult(data);
    } catch (err: any) {
      setResult(null);
      setError(err?.response?.data?.message ?? 'Could not find a matching registration application.');
    } finally {
      setLoading(false);
    }
  }

  function handleLookup(e: FormEvent) {
    e.preventDefault();
    if (!refInput.trim() || (!emailInput.trim() && !tokenParam.trim())) {
      setError('Please enter both your Registration Reference Number and Email Address.');
      return;
    }
    setTokenParam('');
    setSearchParams({ ref: refInput.trim() });
    fetchStatus(refInput, undefined, emailInput);
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #16110e 0%, #241914 55%, #120d0b 100%)',
        color: '#f5f0eb',
        padding: '2rem 1rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
      }}
    >
      {/* Header */}
      <div
        style={{
          width: '100%',
          maxWidth: 680,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.5rem',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <Link to="/login" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', color: '#f5f0eb' }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: 'linear-gradient(135deg, #c87f3d, #8d5222)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 18,
            }}
          >
            ☕
          </div>
          <strong style={{ fontSize: '1.05rem' }}>
            Flavor Coffee <span style={{ color: '#e09b57' }}>ERP</span>
          </strong>
        </Link>

        <Link
          to="/login"
          style={{
            padding: '8px 14px',
            borderRadius: 8,
            border: '1px solid rgba(255,255,255,0.14)',
            color: '#e2d9d0',
            textDecoration: 'none',
            fontSize: '0.82rem',
            fontWeight: 600,
          }}
        >
          ← Back to Sign In
        </Link>
      </div>

      {/* Status Display Card */}
      <div
        style={{
          width: '100%',
          maxWidth: 680,
          background: 'rgba(28, 22, 18, 0.94)',
          border: '1px solid rgba(224, 155, 87, 0.22)',
          borderRadius: 16,
          padding: '2.25rem',
          boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
        }}
      >
        {loading && (
          <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: '#d4c8bc' }}>
            <div style={{ fontSize: 32, marginBottom: 10 }}>⏳</div>
            Checking your registration status...
          </div>
        )}

        {!loading && result && (
          <div>
            {result.status === 'PENDING' && (
              <div style={{ textAlign: 'center' }}>
                <div
                  style={{
                    width: 68,
                    height: 68,
                    borderRadius: '50%',
                    background: 'rgba(245, 158, 11, 0.16)',
                    border: '2px solid rgba(245, 158, 11, 0.45)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 30,
                    marginBottom: 16,
                  }}
                >
                  ⏳
                </div>
                <div
                  style={{
                    display: 'inline-block',
                    padding: '4px 12px',
                    borderRadius: 999,
                    background: 'rgba(245, 158, 11, 0.16)',
                    color: '#fbbf24',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    marginBottom: 12,
                  }}
                >
                  PENDING REVIEW
                </div>
                <h1 style={{ fontSize: '1.65rem', fontWeight: 800, margin: '0 0 10px', color: '#fff' }}>
                  Your application has been submitted!
                </h1>
                <p style={{ color: '#c4b7aa', fontSize: '0.94rem', lineHeight: 1.6, margin: '0 0 22px' }}>
                  Thank you, <strong>{result.contactName}</strong> ({result.businessName}). The Flavor Coffee management team
                  is currently reviewing your application. Your Customer Portal access will be available immediately after approval.
                </p>

                <div
                  style={{
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px dashed rgba(224,155,87,0.4)',
                    borderRadius: 12,
                    padding: '14px 18px',
                    marginBottom: 22,
                  }}
                >
                  <div style={{ fontSize: '0.75rem', color: '#b7a99a', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Registration Reference Number
                  </div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#f1b87e', fontFamily: 'monospace', marginTop: 4 }}>
                    {result.referenceNo}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: '#9c8f82', marginTop: 6 }}>
                    Submitted on {new Date(result.submittedAt).toLocaleString()}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                  <button
                    onClick={() => fetchStatus(result.referenceNo, tokenParam || undefined, emailInput || undefined)}
                    style={{
                      padding: '10px 20px',
                      borderRadius: 8,
                      border: '1px solid rgba(224,155,87,0.4)',
                      background: 'rgba(200,127,61,0.16)',
                      color: '#f1b87e',
                      fontWeight: 700,
                      cursor: 'pointer',
                      fontSize: '0.88rem',
                    }}
                  >
                    🔄 Refresh Status
                  </button>
                </div>
              </div>
            )}

            {result.status === 'APPROVED' && (
              <div style={{ textAlign: 'center' }}>
                <div
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: '50%',
                    background: 'rgba(16, 185, 129, 0.16)',
                    border: '2px solid rgba(16, 185, 129, 0.5)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 32,
                    marginBottom: 16,
                  }}
                >
                  🎉
                </div>
                <div
                  style={{
                    display: 'inline-block',
                    padding: '4px 12px',
                    borderRadius: 999,
                    background: 'rgba(16, 185, 129, 0.16)',
                    color: '#34d399',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    marginBottom: 12,
                  }}
                >
                  APPROVED
                </div>
                <h1 style={{ fontSize: '1.7rem', fontWeight: 800, margin: '0 0 10px', color: '#fff' }}>
                  You're officially part of Flavor Coffee!
                </h1>
                <p style={{ color: '#c4b7aa', fontSize: '0.95rem', lineHeight: 1.6, margin: '0 0 22px' }}>
                  Congratulations, <strong>{result.businessName}</strong>! Your account has been approved and activated.
                  You can now sign in to the Customer Portal using your registered email and password.
                </p>

                <div style={{ fontSize: '0.8rem', color: '#9c8f82', marginBottom: 22 }}>
                  Reference: <strong style={{ color: '#e2d9d0', fontFamily: 'monospace' }}>{result.referenceNo}</strong>
                </div>

                <Link
                  to="/login"
                  style={{
                    display: 'inline-block',
                    padding: '13px 30px',
                    borderRadius: 10,
                    background: 'linear-gradient(135deg, #10b981, #059669)',
                    color: '#fff',
                    textDecoration: 'none',
                    fontWeight: 700,
                    fontSize: '0.96rem',
                    boxShadow: '0 6px 20px rgba(16, 185, 129, 0.35)',
                  }}
                >
                  Go to Customer Login →
                </Link>
              </div>
            )}

            {result.status === 'DENIED' && (
              <div style={{ textAlign: 'center' }}>
                <div
                  style={{
                    width: 68,
                    height: 68,
                    borderRadius: '50%',
                    background: 'rgba(239, 68, 68, 0.14)',
                    border: '2px solid rgba(239, 68, 68, 0.4)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 28,
                    marginBottom: 16,
                  }}
                >
                  ✖
                </div>
                <div
                  style={{
                    display: 'inline-block',
                    padding: '4px 12px',
                    borderRadius: 999,
                    background: 'rgba(239, 68, 68, 0.14)',
                    color: '#f87171',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    marginBottom: 12,
                  }}
                >
                  NOT APPROVED
                </div>
                <h1 style={{ fontSize: '1.65rem', fontWeight: 800, margin: '0 0 10px', color: '#fff' }}>
                  Registration Not Approved
                </h1>
                <p style={{ color: '#c4b7aa', fontSize: '0.94rem', lineHeight: 1.6, margin: '0 0 20px' }}>
                  We are unable to grant Customer Portal access for <strong>{result.businessName}</strong> (Reference:{' '}
                  <span style={{ fontFamily: 'monospace' }}>{result.referenceNo}</span>) at this time.
                </p>
                <div
                  style={{
                    padding: '14px 18px',
                    borderRadius: 10,
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    fontSize: '0.86rem',
                    color: '#d4c8bc',
                    lineHeight: 1.5,
                  }}
                >
                  For further information or to clarify your business details, please contact the Flavor Coffee sales and
                  management team directly.
                </div>
              </div>
            )}
          </div>
        )}

        {/* Manual Lookup Form (shown when no result or user wants to check another) */}
        {(!loading && (!result || error)) && (
          <div>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 800, margin: '0 0 6px', color: '#fff' }}>
              Check Registration Status
            </h2>
            <p style={{ margin: '0 0 18px', color: '#b7a99a', fontSize: '0.88rem' }}>
              Enter your registration reference number and the email address you used to apply.
            </p>

            {error && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: 'rgba(239,68,68,0.14)',
                  border: '1px solid rgba(239,68,68,0.4)',
                  color: '#fca5a5',
                  fontSize: '0.85rem',
                  marginBottom: 16,
                }}
              >
                ⚠️ {error}
              </div>
            )}

            <form onSubmit={handleLookup} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#d4c8bc', marginBottom: 6 }}>
                  Registration Reference Number *
                </label>
                <input
                  required
                  value={refInput}
                  onChange={(e) => setRefInput(e.target.value)}
                  placeholder="e.g. REG-2026-0001"
                  style={lookupInputStyle}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#d4c8bc', marginBottom: 6 }}>
                  Registered Email Address *
                </label>
                <input
                  required
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="orders@yourbusiness.et"
                  style={lookupInputStyle}
                />
              </div>
              <button
                type="submit"
                style={{
                  padding: '11px 22px',
                  borderRadius: 8,
                  border: 'none',
                  background: 'linear-gradient(135deg, #c87f3d, #a45e24)',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  marginTop: 4,
                }}
              >
                Check Status
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

const lookupInputStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '10px 12px',
  borderRadius: 8,
  border: '1px solid rgba(255,255,255,0.14)',
  background: 'rgba(255,255,255,0.05)',
  color: '#fff',
  fontSize: '0.9rem',
  outline: 'none',
};
