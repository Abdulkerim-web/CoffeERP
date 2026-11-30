import React, { useEffect, useState } from 'react'
import { Routes, Route, Navigate, Link, useLocation } from 'react-router-dom'
import { usePortalAuth } from './store/portalAuthStore'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import CatalogPage from './pages/CatalogPage'
import OrdersPage from './pages/OrdersPage'
import OrderDetailPage from './pages/OrderDetailPage'
import PlaceOrderPage from './pages/PlaceOrderPage'
import InvoicesPage from './pages/InvoicesPage'
import ProfilePage from './pages/ProfilePage'

function RequireAuth({ children }: { children: React.ReactNode }) {
  const token = usePortalAuth(s => s.token)
  if (!token) return <Navigate to="/login" replace />
  return <>{children}</>
}

function PortalLayout() {
  const { user, logout } = usePortalAuth()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  const navItems = [
    { path: '/dashboard', label: '🏠 Dashboard' },
    { path: '/catalog', label: '☕ Catalog' },
    { path: '/orders', label: '📦 My Orders' },
    { path: '/invoices', label: '🧾 Invoices' },
    { path: '/profile', label: '👤 Profile' },
  ]

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', fontFamily: 'system-ui, sans-serif', backgroundColor: '#f8f5f0' }}>
      {/* Header */}
      <header style={{ background: '#1a1a1a', color: '#fff', padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 60, boxShadow: '0 2px 8px rgba(0,0,0,0.3)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 24 }}>☕</span>
          <span style={{ fontWeight: 700, fontSize: 18, letterSpacing: 0.5 }}>Flavor ERP — Customer Portal</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span style={{ fontSize: 14, color: '#ccc' }}>
            {user?.customerName ?? user?.name}
          </span>
          <button onClick={logout} style={{ background: '#c0392b', border: 'none', color: '#fff', padding: '6px 14px', borderRadius: 6, cursor: 'pointer', fontSize: 13 }}>
            Sign Out
          </button>
        </div>
      </header>

      <div style={{ display: 'flex', flex: 1 }}>
        {/* Sidebar */}
        <nav style={{ width: 220, background: '#fff', borderRight: '1px solid #e0d9d0', padding: '20px 0', flexShrink: 0 }}>
          {navItems.map(item => (
            <Link
              key={item.path}
              to={item.path}
              style={{
                display: 'block', padding: '12px 24px', textDecoration: 'none',
                color: location.pathname.startsWith(item.path) ? '#6b4226' : '#444',
                background: location.pathname.startsWith(item.path) ? '#fdf0e0' : 'transparent',
                borderLeft: location.pathname.startsWith(item.path) ? '3px solid #6b4226' : '3px solid transparent',
                fontWeight: location.pathname.startsWith(item.path) ? 600 : 400,
                fontSize: 14, transition: 'all 0.15s',
              }}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Main content */}
        <main style={{ flex: 1, padding: 32, overflowY: 'auto' }}>
          <Routes>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/catalog" element={<CatalogPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/orders/new" element={<PlaceOrderPage />} />
            <Route path="/orders/:id" element={<OrderDetailPage />} />
            <Route path="/invoices" element={<InvoicesPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}

export default function App() {
  const loadProfile = usePortalAuth(s => s.loadProfile)
  useEffect(() => { loadProfile() }, [])

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/*"
        element={
          <RequireAuth>
            <PortalLayout />
          </RequireAuth>
        }
      />
    </Routes>
  )
}
