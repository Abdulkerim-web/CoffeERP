import React, { useState, useEffect } from 'react';
import api from '../../lib/api';
import { useAuthStore } from '../../store/authStore';

export default function RepProfilePage() {
  const loadMe = useAuthStore((s) => s.loadMe);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Contact info state
  const [phone, setPhone] = useState('');
  const [additionalContact, setAdditionalContact] = useState('');
  const [address, setAddress] = useState('');
  const [savingContact, setSavingContact] = useState(false);

  // Change Username state
  const [newUsername, setNewUsername] = useState('');
  const [usernameLoading, setUsernameLoading] = useState(false);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [usernameSuccess, setUsernameSuccess] = useState<string | null>(null);

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  useEffect(() => {
    loadProfile();
  }, []);

  async function loadProfile() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/rep-portal/profile');
      const p = res.data?.data ?? res.data;
      setProfile(p);
      setPhone(p.phone || '');
      setAdditionalContact(p.additionalContact || '');
      setAddress(p.address || '');
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to load your profile.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveContact(e: React.FormEvent) {
    e.preventDefault();
    setSavingContact(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.put('/rep-portal/profile', {
        phone: phone.trim(),
        additionalContact: additionalContact.trim(),
        address: address.trim(),
      });
      setProfile(res.data?.data ?? res.data);
      setSuccess('Contact information updated.');
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to update profile.');
    } finally {
      setSavingContact(false);
    }
  }

  async function handleChangeUsername(e: React.FormEvent) {
    e.preventDefault();
    setUsernameError(null);
    setUsernameSuccess(null);
    const clean = newUsername.trim().toLowerCase();
    if (!clean || clean.length < 3 || clean.length > 40) {
      setUsernameError('Username must be between 3 and 40 characters.');
      return;
    }
    if (!/^[a-z0-9._-]+$/.test(clean)) {
      setUsernameError('Username may only contain letters, numbers, dots, underscores, and hyphens.');
      return;
    }
    setUsernameLoading(true);
    try {
      const res = await api.put('/rep-portal/profile/username', { newUsername: clean });
      const updated = res.data?.data?.username ?? clean;
      setProfile((prev: any) => ({ ...prev, username: updated }));
      setNewUsername('');
      setUsernameSuccess(`Username updated to "${updated}". Use this username on your next login.`);
      await loadMe();
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setUsernameError(Array.isArray(msg) ? msg.join(', ') : msg ?? 'Failed to update username.');
    } finally {
      setUsernameLoading(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('All password fields are required.');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setPasswordError('New password must be at least 8 characters and include at least one letter and one number.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }
    setPasswordLoading(true);
    try {
      await api.put('/rep-portal/profile/password', {
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Password changed successfully. Your new password is active immediately.');
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setPasswordError(Array.isArray(msg) ? msg.join(', ') : msg ?? 'Failed to change password.');
    } finally {
      setPasswordLoading(false);
    }
  }

  async function handleViewIdDoc() {
    try {
      const res = await api.get('/rep-portal/profile/id-document', { responseType: 'blob' });
      const blob = new Blob([res.data], { type: String(res.headers['content-type'] || 'application/octet-stream') });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Unable to open ID document.');
    }
  }

  if (loading) {
    return <div style={{ padding: '2rem', color: '#9ca3af' }}>Loading profile...</div>;
  }

  if (!profile) {
    return <div style={{ padding: '1rem', color: '#fca5a5' }}>{error || 'Profile unavailable.'}</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: 920 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: '#fff' }}>My Profile &amp; Account Settings</h1>
        <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#9ca3af' }}>
          Your Sales Representative identity, commission terms, contact details, and login credentials.
        </p>
      </div>

      {error && (
        <div style={{ padding: '0.75rem 1rem', borderRadius: 10, background: 'rgba(239,68,68,0.12)', color: '#fca5a5', fontSize: '0.84rem' }}>
          {error}
        </div>
      )}
      {success && (
        <div style={{ padding: '0.75rem 1rem', borderRadius: 10, background: 'rgba(16,185,129,0.12)', color: '#6ee7b7', fontSize: '0.84rem' }}>
          {success}
        </div>
      )}

      {/* Identity Overview */}
      <div style={cardStyle}>
        <h3 style={sectionTitleStyle}>Representative Identity (Read-Only)</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.9rem', fontSize: '0.84rem' }}>
          <Info label="Sales Rep Code" value={profile.repCode} mono />
          <Info label="Full Name" value={profile.fullName} />
          <Info label="Username" value={profile.username || profile.account?.employeeId || '—'} mono />
          <Info label="Account Status" value={profile.status} />
          <Info label="Commission Rate" value={`${profile.commissionRatePercent}% (Configured)`} />
          <Info label="Assigned Customers" value={String(profile.assignedCustomersCount ?? 0)} />
          <Info label="Registered Date" value={new Date(profile.registeredAt).toLocaleDateString()} />
          <Info
            label="ID Document"
            value={profile.hasIdDocument ? profile.idDocumentName || 'Verified on file' : 'Not uploaded'}
          />
        </div>

        {profile.hasIdDocument && (
          <div style={{ marginTop: '1rem' }}>
            <button onClick={handleViewIdDoc} style={btnStyle}>
              View My ID Document
            </button>
          </div>
        )}
      </div>

      {/* Contact Information */}
      <form onSubmit={handleSaveContact} style={cardStyle}>
        <h3 style={sectionTitleStyle}>Contact Information</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.9rem' }}>
          <div>
            <label style={labelStyle}>Phone Number</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} style={inputStyle} required />
          </div>
          <div>
            <label style={labelStyle}>Additional Contact</label>
            <input value={additionalContact} onChange={(e) => setAdditionalContact(e.target.value)} style={inputStyle} placeholder="Optional" />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={labelStyle}>Address</label>
            <input value={address} onChange={(e) => setAddress(e.target.value)} style={inputStyle} placeholder="Optional" />
          </div>
        </div>
        <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" disabled={savingContact} style={primaryBtnStyle}>
            {savingContact ? 'Saving...' : 'Save Contact Info'}
          </button>
        </div>
      </form>

      {/* Account Settings: Change Username & Change Password */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.1rem' }}>
        {/* Change Username */}
        <form onSubmit={handleChangeUsername} style={cardStyle}>
          <h3 style={sectionTitleStyle}>Account Settings — Change Username</h3>
          {usernameError && (
            <div style={errBoxStyle}>{usernameError}</div>
          )}
          {usernameSuccess && (
            <div style={okBoxStyle}>{usernameSuccess}</div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div>
              <label style={labelStyle}>Current Username</label>
              <input
                readOnly
                value={profile.username || profile.account?.employeeId || ''}
                style={{ ...inputStyle, opacity: 0.65, cursor: 'not-allowed', fontFamily: 'monospace' }}
              />
            </div>
            <div>
              <label style={labelStyle}>New Username *</label>
              <input
                required
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value.toLowerCase())}
                placeholder="e.g. abebe.sales"
                autoComplete="off"
                style={inputStyle}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" disabled={usernameLoading} style={primaryBtnStyle}>
                {usernameLoading ? 'Updating...' : 'Save Username'}
              </button>
            </div>
          </div>
        </form>

        {/* Change Password */}
        <form onSubmit={handleChangePassword} style={cardStyle}>
          <h3 style={sectionTitleStyle}>Account Settings — Change Password</h3>
          {passwordError && (
            <div style={errBoxStyle}>{passwordError}</div>
          )}
          {passwordSuccess && (
            <div style={okBoxStyle}>{passwordSuccess}</div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div>
              <label style={labelStyle}>Current Password *</label>
              <div style={{ position: 'relative' }}>
                <input
                  required
                  type={showCurrentPw ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  style={{ ...inputStyle, paddingRight: 48 }}
                />
                <button type="button" onClick={() => setShowCurrentPw((v) => !v)} style={toggleBtnStyle}>
                  {showCurrentPw ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
            <div>
              <label style={labelStyle}>New Password * (min 8 chars, letter + number)</label>
              <div style={{ position: 'relative' }}>
                <input
                  required
                  type={showNewPw ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  style={{ ...inputStyle, paddingRight: 48 }}
                />
                <button type="button" onClick={() => setShowNewPw((v) => !v)} style={toggleBtnStyle}>
                  {showNewPw ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
            <div>
              <label style={labelStyle}>Confirm New Password *</label>
              <div style={{ position: 'relative' }}>
                <input
                  required
                  type={showConfirmPw ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  style={{ ...inputStyle, paddingRight: 48 }}
                />
                <button type="button" onClick={() => setShowConfirmPw((v) => !v)} style={toggleBtnStyle}>
                  {showConfirmPw ? 'Hide' : 'Show'}
                </button>
              </div>
              {confirmPassword && newPassword !== confirmPassword && (
                <div style={{ fontSize: '0.74rem', color: '#fca5a5', marginTop: 4 }}>
                  Passwords do not match.
                </div>
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" disabled={passwordLoading} style={primaryBtnStyle}>
                {passwordLoading ? 'Changing...' : 'Change Password'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function Info({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div style={{ fontSize: '0.7rem', color: '#9ca3af', textTransform: 'uppercase', marginBottom: 2 }}>{label}</div>
      <div style={{ color: mono ? '#e0a569' : '#fff', fontWeight: 700, fontFamily: mono ? 'monospace' : 'inherit' }}>
        {value}
      </div>
    </div>
  );
}

const cardStyle: React.CSSProperties = {
  padding: '1.2rem',
  borderRadius: 14,
  background: 'rgba(22, 25, 37, 0.88)',
  border: '1px solid rgba(255,255,255,0.08)',
};
const sectionTitleStyle: React.CSSProperties = {
  margin: '0 0 1rem',
  fontSize: '0.96rem',
  fontWeight: 700,
  color: '#fff',
};
const labelStyle: React.CSSProperties = {
  display: 'block', fontSize: '0.76rem', fontWeight: 600, color: '#d1d5db', marginBottom: 4,
};
const inputStyle: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', padding: '0.55rem 0.75rem', borderRadius: 8,
  border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.04)', color: '#fff', fontSize: '0.84rem',
};
const btnStyle: React.CSSProperties = {
  padding: '0.48rem 0.95rem', borderRadius: 8, border: '1px solid rgba(255,255,255,0.14)',
  background: 'rgba(255,255,255,0.06)', color: '#fff', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer',
};
const primaryBtnStyle: React.CSSProperties = {
  padding: '0.55rem 1.25rem',
  borderRadius: 8,
  border: 'none',
  background: 'linear-gradient(135deg, #c87f3d, #9d5b24)',
  color: '#fff',
  fontWeight: 700,
  fontSize: '0.84rem',
  cursor: 'pointer',
};
const toggleBtnStyle: React.CSSProperties = {
  position: 'absolute',
  right: 8,
  top: '50%',
  transform: 'translateY(-50%)',
  background: 'transparent',
  border: 'none',
  color: '#9ca3af',
  fontSize: '0.72rem',
  fontWeight: 700,
  cursor: 'pointer',
};
const errBoxStyle: React.CSSProperties = {
  padding: '0.6rem 0.8rem', borderRadius: 8, background: 'rgba(239,68,68,0.14)', color: '#fca5a5', fontSize: '0.8rem', marginBottom: '0.75rem',
};
const okBoxStyle: React.CSSProperties = {
  padding: '0.6rem 0.8rem', borderRadius: 8, background: 'rgba(16,185,129,0.14)', color: '#6ee7b7', fontSize: '0.8rem', marginBottom: '0.75rem',
};
