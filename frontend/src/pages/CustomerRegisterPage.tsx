import { useState, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../lib/api';

const BUSINESS_TYPES = [
  { value: 'CAFE', label: 'Café / Coffee Shop' },
  { value: 'RESTAURANT', label: 'Restaurant' },
  { value: 'HOTEL', label: 'Hotel & Hospitality' },
  { value: 'DISTRIBUTOR', label: 'Distributor / Wholesaler' },
  { value: 'RETAILER', label: 'Retailer' },
  { value: 'OTHER', label: 'Other' },
];

export default function CustomerRegisterPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [hasSalesRep, setHasSalesRep] = useState<boolean>(false);
  const [repCodeInput, setRepCodeInput] = useState('');
  const [repVerifying, setRepVerifying] = useState(false);
  const [repVerifyError, setRepVerifyError] = useState('');
  const [verifiedRep, setVerifiedRep] = useState<{
    id: string;
    repCode: string;
    fullName: string;
  } | null>(null);
  const [repConfirmed, setRepConfirmed] = useState(false);

  const [form, setForm] = useState({
    businessName: '',
    businessType: 'CAFE',
    tinNumber: '',
    address: '',
    city: 'Addis Ababa',
    contactName: '',
    email: '',
    phone: '',
    alternatePhone: '',
    password: '',
    confirmPassword: '',
    message: '',
  });

  const setField = (k: keyof typeof form, v: string) =>
    setForm((prev) => ({ ...prev, [k]: v }));

  const passwordStrength = (() => {
    const p = form.password;
    if (!p) return null;
    let score = 0;
    if (p.length >= 8) score++;
    if (/[A-Z]/.test(p) && /[a-z]/.test(p)) score++;
    if (/\d/.test(p)) score++;
    if (/[^A-Za-z0-9]/.test(p)) score++;
    if (score <= 1) return { label: 'Weak', color: '#ef4444', width: '25%' };
    if (score === 2) return { label: 'Fair', color: '#f59e0b', width: '50%' };
    if (score === 3) return { label: 'Good', color: '#3b82f6', width: '75%' };
    return { label: 'Strong', color: '#10b981', width: '100%' };
  })();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!form.businessName.trim() || !form.address.trim() || !form.city.trim() || !form.contactName.trim()) {
      setError('Please fill in all required business and contact fields.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (hasSalesRep && (!verifiedRep || !repConfirmed)) {
      setError('Please verify and confirm your Sales Representative ID, or select "No, I came directly".');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        ...form,
        email: form.email.trim().toLowerCase(),
        tinNumber: form.tinNumber.trim() || undefined,
        alternatePhone: form.alternatePhone.trim() || undefined,
        message: form.message.trim() || undefined,
        salesRepCode: hasSalesRep && verifiedRep && repConfirmed ? verifiedRep.repCode : undefined,
      };
      const res = await api.post('/customer-registrations', payload);
      const data = res.data?.data ?? res.data;

      localStorage.setItem(
        'flavor_last_registration',
        JSON.stringify({ ref: data.referenceNo, token: data.statusToken }),
      );

      navigate(`/registration-status?ref=${encodeURIComponent(data.referenceNo)}&token=${encodeURIComponent(data.statusToken)}`);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setError(Array.isArray(msg) ? msg.join(', ') : msg ?? 'Failed to submit registration. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyRep() {
    const code = repCodeInput.trim().toUpperCase();
    if (!code) {
      setRepVerifyError('Please enter a Sales Representative ID (e.g. SR-001).');
      return;
    }
    setRepVerifying(true);
    setRepVerifyError('');
    setVerifiedRep(null);
    setRepConfirmed(false);
    try {
      const res = await api.get(`/sales-representatives/verify/${encodeURIComponent(code)}`);
      const rep = res.data?.data ?? res.data;
      setVerifiedRep({ id: rep.id, repCode: rep.repCode, fullName: rep.fullName });
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setRepVerifyError(Array.isArray(msg) ? msg.join(', ') : msg ?? 'Sales Representative ID could not be verified.');
    } finally {
      setRepVerifying(false);
    }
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
      {/* Top Bar */}
      <div
        style={{
          width: '100%',
          maxWidth: 820,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: '1.5rem',
        }}
      >
        <Link
          to="/login"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            textDecoration: 'none',
            color: '#f5f0eb',
          }}
        >
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              background: 'linear-gradient(135deg, #c87f3d, #8d5222)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 20,
              boxShadow: '0 4px 14px rgba(200,127,61,0.35)',
            }}
          >
            ☕
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.05rem', letterSpacing: '-0.01em' }}>
              Flavor Coffee <span style={{ color: '#e09b57' }}>ERP</span>
            </div>
            <div style={{ fontSize: '0.72rem', color: '#b7a99a' }}>Commercial Customer Registration</div>
          </div>
        </Link>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <Link
            to="/registration-status"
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
            Check Application Status
          </Link>
          <Link
            to="/login"
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              background: 'rgba(200,127,61,0.16)',
              border: '1px solid rgba(200,127,61,0.35)',
              color: '#f1b87e',
              textDecoration: 'none',
              fontSize: '0.82rem',
              fontWeight: 700,
            }}
          >
            ← Back to Sign In
          </Link>
        </div>
      </div>

      {/* Main Card */}
      <div
        style={{
          width: '100%',
          maxWidth: 820,
          background: 'rgba(28, 22, 18, 0.92)',
          border: '1px solid rgba(224, 155, 87, 0.2)',
          borderRadius: 16,
          padding: '2rem',
          boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
        }}
      >
        <div style={{ marginBottom: '1.75rem' }}>
          <span
            style={{
              display: 'inline-block',
              padding: '4px 12px',
              borderRadius: 999,
              background: 'rgba(200,127,61,0.16)',
              color: '#f1b87e',
              fontSize: '0.74rem',
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              marginBottom: 8,
            }}
          >
            Partner With Us
          </span>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, margin: '0 0 6px', color: '#fff' }}>
            Register as a Flavor Coffee Customer
          </h1>
          <p style={{ margin: 0, color: '#b7a99a', fontSize: '0.9rem', lineHeight: 1.5 }}>
            Apply for a commercial buyer account to order green & roasted Ethiopian coffee directly from our ERP portal.
            Applications are reviewed by our management team.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              padding: '12px 16px',
              borderRadius: 10,
              background: 'rgba(239, 68, 68, 0.14)',
              border: '1px solid rgba(239, 68, 68, 0.45)',
              color: '#fca5a5',
              fontSize: '0.88rem',
              marginBottom: '1.5rem',
            }}
          >
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
          {/* Section 1: Business Information */}
          <section>
            <h2 style={sectionTitleStyle}>1. Business Information</h2>
            <div style={grid2Style}>
              <div>
                <label style={labelStyle}>Business / Company Name *</label>
                <input
                  style={inputStyle}
                  required
                  value={form.businessName}
                  onChange={(e) => setField('businessName', e.target.value)}
                  placeholder="e.g. Tomoca Coffee Bole"
                />
              </div>
              <div>
                <label style={labelStyle}>Business Type *</label>
                <select
                  style={inputStyle}
                  value={form.businessType}
                  onChange={(e) => setField('businessType', e.target.value)}
                >
                  {BUSINESS_TYPES.map((t) => (
                    <option key={t.value} value={t.value} style={{ background: '#1c1612' }}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>TIN Number (Optional)</label>
                <input
                  style={inputStyle}
                  value={form.tinNumber}
                  onChange={(e) => setField('tinNumber', e.target.value)}
                  placeholder="e.g. 0012345678"
                />
              </div>
              <div>
                <label style={labelStyle}>City *</label>
                <input
                  style={inputStyle}
                  required
                  value={form.city}
                  onChange={(e) => setField('city', e.target.value)}
                  placeholder="Addis Ababa"
                />
              </div>
            </div>
            <div style={{ marginTop: 14 }}>
              <label style={labelStyle}>Business Address *</label>
              <input
                style={inputStyle}
                required
                value={form.address}
                onChange={(e) => setField('address', e.target.value)}
                placeholder="Sub-city, Woreda, Street / Building"
              />
            </div>
          </section>

          {/* Section 2: Contact Information */}
          <section>
            <h2 style={sectionTitleStyle}>2. Contact Information</h2>
            <div style={grid2Style}>
              <div>
                <label style={labelStyle}>Contact Person Full Name *</label>
                <input
                  style={inputStyle}
                  required
                  value={form.contactName}
                  onChange={(e) => setField('contactName', e.target.value)}
                  placeholder="e.g. Dawit Bekele"
                />
              </div>
              <div>
                <label style={labelStyle}>Business Email *</label>
                <input
                  style={inputStyle}
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setField('email', e.target.value)}
                  placeholder="orders@yourbusiness.et"
                />
              </div>
              <div>
                <label style={labelStyle}>Phone Number *</label>
                <input
                  style={inputStyle}
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setField('phone', e.target.value)}
                  placeholder="+251 91 123 4567"
                />
              </div>
              <div>
                <label style={labelStyle}>Alternate Phone Number (Optional)</label>
                <input
                  style={inputStyle}
                  type="tel"
                  value={form.alternatePhone}
                  onChange={(e) => setField('alternatePhone', e.target.value)}
                  placeholder="+251 91 000 0000"
                />
              </div>
            </div>
          </section>

          {/* Section 3: Account Credentials */}
          <section>
            <h2 style={sectionTitleStyle}>3. Account Credentials</h2>
            <div style={grid2Style}>
              <div>
                <label style={labelStyle}>Password * (min. 8 characters)</label>
                <input
                  style={inputStyle}
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setField('password', e.target.value)}
                  placeholder="••••••••"
                />
                {passwordStrength && (
                  <div style={{ marginTop: 6 }}>
                    <div style={{ height: 4, borderRadius: 4, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: passwordStrength.width, background: passwordStrength.color, transition: 'width 0.2s' }} />
                    </div>
                    <div style={{ fontSize: '0.72rem', color: passwordStrength.color, marginTop: 3, fontWeight: 600 }}>
                      Strength: {passwordStrength.label}
                    </div>
                  </div>
                )}
              </div>
              <div>
                <label style={labelStyle}>Confirm Password *</label>
                <input
                  style={inputStyle}
                  type="password"
                  required
                  minLength={8}
                  value={form.confirmPassword}
                  onChange={(e) => setField('confirmPassword', e.target.value)}
                  placeholder="••••••••"
                />
                {form.confirmPassword && form.password !== form.confirmPassword && (
                  <div style={{ fontSize: '0.74rem', color: '#f87171', marginTop: 4 }}>
                    Passwords do not match
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Section 4: Sales Representative Attribution */}
          <section>
            <h2 style={sectionTitleStyle}>4. Sales Representative Referral</h2>
            <p style={{ margin: '0 0 12px', fontSize: '0.84rem', color: '#d4c8bc' }}>
              Were you introduced to Flavor Coffee by a sales representative?
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: hasSalesRep ? 14 : 0 }}>
              <button
                type="button"
                onClick={() => {
                  setHasSalesRep(false);
                  setVerifiedRep(null);
                  setRepConfirmed(false);
                  setRepVerifyError('');
                }}
                style={{
                  padding: '9px 16px',
                  borderRadius: 8,
                  border: !hasSalesRep ? '1.5px solid #c87f3d' : '1px solid rgba(255,255,255,0.14)',
                  background: !hasSalesRep ? 'rgba(200,127,61,0.18)' : 'rgba(255,255,255,0.04)',
                  color: !hasSalesRep ? '#f8d2a7' : '#d4c8bc',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                No, I came directly to Flavor Coffee
              </button>
              <button
                type="button"
                onClick={() => setHasSalesRep(true)}
                style={{
                  padding: '9px 16px',
                  borderRadius: 8,
                  border: hasSalesRep ? '1.5px solid #c87f3d' : '1px solid rgba(255,255,255,0.14)',
                  background: hasSalesRep ? 'rgba(200,127,61,0.18)' : 'rgba(255,255,255,0.04)',
                  color: hasSalesRep ? '#f8d2a7' : '#d4c8bc',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Yes, a sales representative introduced me
              </button>
            </div>

            {hasSalesRep && (
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.1)',
                }}
              >
                <label style={labelStyle}>Sales Representative ID * (e.g. SR-001)</label>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input
                    style={{ ...inputStyle, flex: '1 1 200px', textTransform: 'uppercase' }}
                    value={repCodeInput}
                    onChange={(e) => {
                      setRepCodeInput(e.target.value.toUpperCase());
                      setVerifiedRep(null);
                      setRepConfirmed(false);
                      setRepVerifyError('');
                    }}
                    placeholder="SR-001"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyRep}
                    disabled={repVerifying || !repCodeInput.trim()}
                    style={{
                      padding: '10px 18px',
                      borderRadius: 8,
                      border: '1px solid rgba(200,127,61,0.5)',
                      background: 'rgba(200,127,61,0.22)',
                      color: '#f8d2a7',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      cursor: repVerifying ? 'wait' : 'pointer',
                    }}
                  >
                    {repVerifying ? 'Verifying...' : 'Verify ID'}
                  </button>
                </div>

                {repVerifyError && (
                  <div style={{ marginTop: 10, fontSize: '0.82rem', color: '#fca5a5' }}>
                    {repVerifyError}
                  </div>
                )}

                {verifiedRep && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: '12px 14px',
                      borderRadius: 8,
                      background: repConfirmed ? 'rgba(16,185,129,0.14)' : 'rgba(59,130,246,0.12)',
                      border: repConfirmed
                        ? '1px solid rgba(16,185,129,0.4)'
                        : '1px solid rgba(59,130,246,0.35)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#6ee7b7' }}>
                        ✓ Representative found ({verifiedRep.repCode})
                      </div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#fff', marginTop: 2 }}>
                        Name: {verifiedRep.fullName}
                      </div>
                    </div>
                    {repConfirmed ? (
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#34d399' }}>
                        ✓ Confirmed
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setRepConfirmed(true)}
                        style={{
                          padding: '8px 16px',
                          borderRadius: 8,
                          border: 'none',
                          background: '#10b981',
                          color: '#fff',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Confirm representative
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Section 5: Additional Information */}
          <section>
            <h2 style={sectionTitleStyle}>5. Additional Information</h2>
            <label style={labelStyle}>Message / Order Volume Notes (Optional)</label>
            <textarea
              style={{ ...inputStyle, minHeight: 86, resize: 'vertical' }}
              value={form.message}
              onChange={(e) => setField('message', e.target.value)}
              placeholder="Tell us about your expected monthly coffee volume, preferred origins, or delivery requirements..."
            />
          </section>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              paddingTop: 8,
              borderTop: '1px solid rgba(255,255,255,0.08)',
            }}
          >
            <span style={{ fontSize: '0.8rem', color: '#9c8f82' }}>
              Your account will be activated once approved by Flavor Coffee management.
            </span>
            <button
              type="submit"
              disabled={loading}
              style={{
                padding: '12px 28px',
                borderRadius: 10,
                border: 'none',
                background: loading ? '#6b4c32' : 'linear-gradient(135deg, #c87f3d, #a45e24)',
                color: '#fff',
                fontSize: '0.95rem',
                fontWeight: 700,
                cursor: loading ? 'not-allowed' : 'pointer',
                boxShadow: '0 6px 20px rgba(200,127,61,0.35)',
              }}
            >
              {loading ? 'Submitting Application...' : 'Submit Registration Application →'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const sectionTitleStyle: React.CSSProperties = {
  fontSize: '0.95rem',
  fontWeight: 700,
  color: '#f1b87e',
  margin: '0 0 12px',
  paddingBottom: 6,
  borderBottom: '1px solid rgba(255,255,255,0.08)',
};

const grid2Style: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
  gap: 14,
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.78rem',
  fontWeight: 600,
  color: '#d4c8bc',
  marginBottom: 6,
};

const inputStyle: React.CSSProperties = {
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
