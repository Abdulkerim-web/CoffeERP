import { useState, FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'

const DEMOS = [
  { label: 'General Manager', email: 'admin@coffeeerp.com',      pass: 'Admin@123456',   highlight: true },
  { label: 'Accountant',      email: 'accountant@coffeeerp.com', pass: 'Pass@123456',    highlight: true },
  { label: 'QC Officer',      email: 'qc@coffeeerp.com',         pass: 'QC@123456',      highlight: true },
  { label: 'Storekeeper Demo',email: 'storekeeper.demo@flavorerp.com', pass: 'Storekeeper@123', highlight: true },
  { label: 'Driver Demo (Yonas)', email: 'driver@coffeeerp.com',     pass: 'Driver@123456',   highlight: true },
  { label: 'Roaster Demo',    email: 'roaster.demo@flavorerp.com',     pass: 'Roaster@123',     highlight: true },
  { label: 'Supplier Demo',   email: 'demo.supplier@flavorcoffee.et', pass: 'supplier123', highlight: true },
  { label: 'Customer Demo',   email: 'portal.test@coffeebi.com', pass: 'Pass@123456', highlight: true },
]

export default function LoginPage() {
  const [identifier, setIdentifier] = useState('admin@coffeeerp.com')
  const [password, setPassword]     = useState('Admin@123456')
  const [error, setError]           = useState('')
  const { login, loading }          = useAuthStore()
  const navigate                    = useNavigate()

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const user = await login(identifier, password)
      // Redirect based on role
      if (user?.role === 'SUPPLIER') {
        navigate('/supplier-portal')
      } else if (user?.role === 'QUALITY_INSPECTOR') {
        navigate('/qc-dashboard')
      } else if (user?.role === 'STORE_KEEPER') {
        navigate('/receiving')
      } else if (user?.role === 'DELIVERY_DRIVER') {
        navigate('/delivery')
      } else if (user?.role === 'HEAD_ROASTER') {
        navigate('/roaster-dashboard')
      } else if (user?.role === 'CUSTOMER') {
        navigate('/customer-portal/dashboard')
      } else if (user?.role === 'SALES_REP') {
        navigate('/rep-portal/dashboard')
      } else {
        navigate('/dashboard')
      }
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Login failed. Check credentials.')
    }
  }

  return (
    <div className="login-page">
      <div className="login-bg" />

      {/* ── Left ── */}
      <div className="login-left">
        <div className="login-brand">
          <div className="login-brand-icon">☕</div>
          <div className="login-brand-text">
            <strong>CoffeeERP</strong>
            <span className="pro">PRO</span>
          </div>
        </div>

        <div className="login-tagline">
          <h2>Manage Every Bean,<br />From Farm to Cup.</h2>
          <p>
            Complete enterprise platform for coffee roasting operations — green coffee
            procurement, quality grading, roasting, packaging, sales, and delivery.
          </p>
        </div>

        <div className="login-features">
          {[
            { icon: '📊', title: 'Live Dashboard',      desc: 'Real-time KPIs, revenue charts, production yield' },
            { icon: '🔬', title: 'Quality Control',     desc: 'SCA cupping scores, inspection & grading' },
            { icon: '📦', title: 'Order Management',    desc: 'Full order lifecycle from draft to delivery' },
            { icon: '🤖', title: 'AI Assistant',        desc: 'Intelligent insights and recommendations' },
          ].map(f => (
            <div className="login-feature" key={f.title}>
              <div className="login-feature-icon">{f.icon}</div>
              <div>
                <h4>{f.title}</h4>
                <p>{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Right ── */}
      <div className="login-right">
        <div className="login-box animate-fadeUp">
          <h2>Welcome back</h2>
          <p>Sign in to your ERP account to continue</p>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Username or Email</label>
              <input
                className="form-input"
                type="text"
                value={identifier}
                onChange={e => setIdentifier(e.target.value)}
                placeholder="username or you@coffeeerp.com"
                required
                autoFocus
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                className="form-input"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>

            {error && <div className="login-error">{error}</div>}

            <button className="login-submit" type="submit" disabled={loading}>
              {loading ? 'Signing in...' : '→  Sign In'}
            </button>
          </form>

          <div
            style={{
              marginTop: 16,
              padding: '12px 14px',
              borderRadius: 10,
              background: 'rgba(200, 127, 61, 0.1)',
              border: '1px solid rgba(200, 127, 61, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                New Coffee Buyer?
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                Apply for a commercial customer account
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <Link
                to="/registration-status"
                style={{
                  fontSize: '0.75rem',
                  color: '#d4a373',
                  textDecoration: 'underline',
                  fontWeight: 600,
                }}
              >
                Status
              </Link>
              <Link
                to="/register"
                style={{
                  padding: '7px 14px',
                  borderRadius: 8,
                  background: 'linear-gradient(135deg, #c87f3d, #a45e24)',
                  color: '#fff',
                  textDecoration: 'none',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                }}
              >
                Register as a Customer
              </Link>
            </div>
          </div>

          <div className="login-demos">
            <div className="login-demos-title">Demo Accounts — click to fill</div>
            {DEMOS.map(a => (
              <div
                key={a.email}
                className={`demo-row${(a as any).highlight ? ' demo-highlight' : ''}`}
                onClick={() => { setIdentifier(a.email); setPassword(a.pass) }}
              >
                <span className="demo-role">{a.label}</span>
                <span className="demo-email">{a.email}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
