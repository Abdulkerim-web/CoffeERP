import React, { useEffect, useState } from 'react'
import portalApi from '../lib/api'

export default function ProfilePage() {
  const [profile, setProfile] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwError, setPwError] = useState('')
  const [pwSuccess, setPwSuccess] = useState('')
  const [pwLoading, setPwLoading] = useState(false)

  useEffect(() => {
    portalApi.get('/profile').then(res => setProfile(res.data)).finally(() => setLoading(false))
  }, [])

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPwError('')
    setPwSuccess('')
    if (newPassword !== confirmPassword) { setPwError('New passwords do not match.'); return }
    if (newPassword.length < 8) { setPwError('Password must be at least 8 characters.'); return }
    setPwLoading(true)
    try {
      await portalApi.patch('/profile/password', { currentPassword, newPassword })
      setPwSuccess('Password changed successfully. Please log in again.')
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('')
    } catch (err: any) {
      setPwError(err.response?.data?.message ?? 'Failed to change password.')
    } finally {
      setPwLoading(false)
    }
  }

  if (loading) return <div style={{ padding: 40, textAlign: 'center', color: '#888' }}>Loading profile...</div>
  if (!profile) return <div style={{ color: '#dc2626' }}>Failed to load profile.</div>

  const customer = profile.portal_customer

  return (
    <div>
      <h2 style={{ margin: '0 0 24px', fontSize: 24, color: '#1a0a00' }}>👤 My Profile</h2>

      {/* Account Info */}
      <div style={{ background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 2px 8px rgba(0,0,0,0.08)', marginBottom: 20 }}>
        <h3 style={{ margin: '0 0 16px', fontSize: 16 }}>Account Information</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <Field label="Full Name" value={profile.name} />
          <Field label="Email" value={profile.email} />
          <Field label="Phone" value={profile.phone ?? '—'} />
          <Field label="Role" value={profile.role} />
          <Field label="Status" value={profile.status} />
          <Field label="Last Login" value={profile.lastLoginAt ? new Date(profile.lastLoginAt).toLocaleString() : '—'} />
        </div>
      </div>

      {/* Customer/Business Info */}
      {customer && (
        <div style={{ background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 2px 8px rgba(0,0,0,0.08)', marginBottom: 20 }}>
          <h3 style={{ margin: '0 0 16px', fontSize: 16 }}>Business Account</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <Field label="Business Name" value={customer.name} />
            <Field label="Business Type" value={customer.businessType ?? '—'} />
            <Field label="Customer ID" value={customer.customerId} />
            <Field label="City" value={customer.city ?? '—'} />
            <Field label="Payment Terms" value={`NET ${customer.paymentTermsDays} days`} />
            <Field label="Credit Status" value={customer.creditStatus} />
            <Field label="Credit Limit" value={`ETB ${customer.creditLimit?.toLocaleString()}`} />
          </div>

          {customer.customer_branches?.length > 0 && (
            <div style={{ marginTop: 20 }}>
              <h4 style={{ margin: '0 0 12px', fontSize: 14, color: '#666' }}>Delivery Branches</h4>
              {customer.customer_branches.map((branch: any) => (
                <div key={branch.id} style={{ background: '#faf8f5', borderRadius: 8, padding: '12px 16px', marginBottom: 8 }}>
                  <strong>{branch.branchName}</strong>{branch.isMain && ' (Main)'}
                  <div style={{ fontSize: 13, color: '#888', marginTop: 4 }}>{branch.address}</div>
                  {branch.contactPerson && <div style={{ fontSize: 13, color: '#888' }}>Contact: {branch.contactPerson}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Change Password */}
      <div style={{ background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
        <h3 style={{ margin: '0 0 16px', fontSize: 16 }}>Change Password</h3>
        <form onSubmit={changePassword} style={{ maxWidth: 400 }}>
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#444', marginBottom: 6 }}>Current Password</label>
            <input type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required
              style={{ width: '100%', padding: '10px 12px', border: '1px solid #ddd', borderRadius: 6, fontSize: 14, boxSizing: 'border-box' }} />
          </div>
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#444', marginBottom: 6 }}>New Password</label>
            <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} required minLength={8}
              style={{ width: '100%', padding: '10px 12px', border: '1px solid #ddd', borderRadius: 6, fontSize: 14, boxSizing: 'border-box' }} />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#444', marginBottom: 6 }}>Confirm New Password</label>
            <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required
              style={{ width: '100%', padding: '10px 12px', border: '1px solid #ddd', borderRadius: 6, fontSize: 14, boxSizing: 'border-box' }} />
          </div>
          {pwError && <div style={{ color: '#dc2626', fontSize: 13, marginBottom: 12 }}>{pwError}</div>}
          {pwSuccess && <div style={{ color: '#059669', fontSize: 13, marginBottom: 12 }}>{pwSuccess}</div>}
          <button type="submit" disabled={pwLoading}
            style={{ background: '#6b3a1f', color: '#fff', border: 'none', padding: '10px 24px', borderRadius: 8, fontWeight: 600, cursor: 'pointer', fontSize: 14 }}>
            {pwLoading ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: 12, color: '#888', marginBottom: 4 }}>{label}</div>
      <div style={{ fontWeight: 600, color: '#333' }}>{value}</div>
    </div>
  )
}
