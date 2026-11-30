import { useEffect, useState } from 'react'
import api from '../../lib/api'

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="portal-subpanel">
      <div style={{ fontSize: 12, color: 'var(--text-2)', marginBottom: 4 }}>{label}</div>
      <div style={{ fontWeight: 700, color: 'var(--text-1)', wordBreak: 'break-word' }}>{value}</div>
    </div>
  )
}

export default function CustomerProfilePage() {
  const [profile, setProfile] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwError, setPwError] = useState('')
  const [pwSuccess, setPwSuccess] = useState('')
  const [pwLoading, setPwLoading] = useState(false)

  useEffect(() => {
    api.get('/portal/profile')
      .then(res => setProfile(res.data?.data ?? res.data))
      .finally(() => setLoading(false))
  }, [])

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPwError('')
    setPwSuccess('')
    if (newPassword !== confirmPassword) { setPwError('New passwords do not match.'); return }
    if (newPassword.length < 8) { setPwError('Password must be at least 8 characters.'); return }
    setPwLoading(true)
    try {
      await api.patch('/portal/profile/password', { currentPassword, newPassword })
      setPwSuccess('Password changed successfully.')
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('')
    } catch (err: any) {
      const msg = err.response?.data?.data?.message ?? err.response?.data?.message ?? 'Failed to change password.'
      setPwError(Array.isArray(msg) ? msg.join(', ') : msg)
    } finally {
      setPwLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="portal-card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-2)' }}>
        Loading profile...
      </div>
    )
  }
  if (!profile) {
    return (
      <div style={{ padding: 18, borderRadius: 10, background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5' }}>
        Failed to load profile.
      </div>
    )
  }

  const customer = profile.portal_customer

  return (
    <div className="portal-page" style={{ maxWidth: 920 }}>
      <div className="portal-header">
        <div>
          <h2>👤 My Profile</h2>
          <p>Manage your portal account details, delivery branches, and security credentials.</p>
        </div>
      </div>

      <div className="portal-card">
        <h3 className="portal-card-title">Account Information</h3>
        <div className="portal-grid-2">
          <Field label="Full Name" value={profile.name} />
          <Field label="Email" value={profile.email} />
          <Field label="Role" value={profile.role} />
          <Field label="Status" value={profile.status} />
          <Field label="Last Login" value={profile.lastLoginAt ? new Date(profile.lastLoginAt).toLocaleString() : '—'} />
        </div>
      </div>

      {customer && (
        <div className="portal-card">
          <h3 className="portal-card-title">Business Account</h3>
          <div className="portal-grid-2">
            <Field label="Business Name" value={customer.name} />
            <Field label="Business Type" value={customer.businessType ?? '—'} />
            <Field label="Customer ID" value={customer.customerId} />
            <Field label="City" value={customer.city ?? '—'} />
            <Field label="Payment Terms" value={`NET ${customer.paymentTermsDays} days`} />
            <Field label="Credit Status" value={customer.creditStatus} />
            <Field label="Credit Limit" value={`ETB ${Number(customer.creditLimit ?? 0).toLocaleString()}`} />
          </div>
          {customer.customer_branches?.length > 0 && (
            <div style={{ marginTop: 20 }}>
              <h4 style={{ margin: '0 0 12px', fontSize: 13.5, color: 'var(--text-2)', fontWeight: 700 }}>
                Delivery Branches
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {customer.customer_branches.map((branch: any) => (
                  <div key={branch.id} className="portal-subpanel">
                    <strong style={{ color: 'var(--text-1)', fontSize: 14 }}>
                      {branch.branchName}{branch.isMain && ' (Main)'}
                    </strong>
                    <div style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 4 }}>{branch.address}</div>
                    {branch.contactPerson && (
                      <div style={{ fontSize: 12.5, color: 'var(--text-2)', marginTop: 2 }}>
                        Contact: {branch.contactPerson}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="portal-card">
        <h3 className="portal-card-title">Change Password</h3>
        <form onSubmit={changePassword} style={{ maxWidth: 420 }}>
          <div style={{ marginBottom: 12 }}>
            <label className="portal-label">Current Password</label>
            <input
              type="password"
              value={currentPassword}
              onChange={e => setCurrentPassword(e.target.value)}
              required
              className="portal-input"
            />
          </div>
          <div style={{ marginBottom: 12 }}>
            <label className="portal-label">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              required
              minLength={8}
              className="portal-input"
            />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label className="portal-label">Confirm New Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              required
              className="portal-input"
            />
          </div>
          {pwError && <div style={{ color: '#fca5a5', fontSize: 13, marginBottom: 12 }}>{pwError}</div>}
          {pwSuccess && <div style={{ color: '#6ee7b7', fontSize: 13, marginBottom: 12 }}>{pwSuccess}</div>}
          <button type="submit" disabled={pwLoading} className="portal-btn-primary">
            {pwLoading ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  )
}
