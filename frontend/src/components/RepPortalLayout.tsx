import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

const REP_NAV = [
  { to: '/rep-portal/dashboard', icon: '📊', label: 'Dashboard' },
  { to: '/rep-portal/customers', icon: '👥', label: 'My Customers' },
  { to: '/rep-portal/sales',     icon: '📈', label: 'My Sales' },
  { to: '/rep-portal/earnings',  icon: '💰', label: 'My Earnings' },
  { to: '/rep-portal/profile',   icon: '👤', label: 'My Profile' },
];

export default function RepPortalLayout() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const repCode = user?.salesRep?.repCode || 'SR-REP';
  const repName = user?.salesRep?.fullName || user?.name || 'Sales Representative';

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(160deg, #0d0f17 0%, #141218 55%, #0b0d13 100%)',
        color: '#f3efe9',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top Navigation Bar */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 40,
          background: 'rgba(15, 17, 26, 0.88)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div
          style={{
            maxWidth: 1320,
            margin: '0 auto',
            padding: '0.75rem 1.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          {/* Brand */}
          <div
            onClick={() => navigate('/rep-portal/dashboard')}
            style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #c87f3d, #8c4d1b)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 18,
                boxShadow: '0 4px 12px rgba(200,127,61,0.3)',
              }}
            >
              ☕
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.98rem', letterSpacing: '-0.01em', color: '#fff' }}>
                Flavor Coffee
              </div>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#e0a569', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                Partner &amp; Sales Rep Portal
              </div>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="rep-desktop-nav" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {REP_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                style={({ isActive }) => ({
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '0.48rem 0.9rem',
                  borderRadius: 9,
                  textDecoration: 'none',
                  fontSize: '0.84rem',
                  fontWeight: isActive ? 700 : 500,
                  color: isActive ? '#f8d2a7' : '#a4aab8',
                  background: isActive ? 'rgba(200,127,61,0.18)' : 'transparent',
                  border: isActive ? '1px solid rgba(200,127,61,0.38)' : '1px solid transparent',
                  transition: 'all 0.15s',
                })}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          {/* Rep Identity & Sign Out */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fff' }}>{repName}</div>
              <div style={{ fontSize: '0.7rem', fontFamily: 'monospace', color: '#e0a569', fontWeight: 700 }}>
                {repCode}
              </div>
            </div>
            <button
              onClick={logout}
              style={{
                padding: '0.45rem 0.85rem',
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.14)',
                background: 'rgba(255,255,255,0.05)',
                color: '#e5e7eb',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Sign Out
            </button>
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Menu"
              style={{
                display: 'none',
                padding: '0.4rem 0.65rem',
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.14)',
                background: 'rgba(255,255,255,0.05)',
                color: '#fff',
                cursor: 'pointer',
              }}
              className="rep-mobile-toggle"
            >
              ☰
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div
            style={{
              padding: '0.5rem 1.25rem 0.9rem',
              borderTop: '1px solid rgba(255,255,255,0.06)',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            {REP_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                style={({ isActive }) => ({
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '0.55rem 0.85rem',
                  borderRadius: 8,
                  textDecoration: 'none',
                  fontSize: '0.86rem',
                  fontWeight: isActive ? 700 : 500,
                  color: isActive ? '#f8d2a7' : '#a4aab8',
                  background: isActive ? 'rgba(200,127,61,0.18)' : 'transparent',
                })}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main
        style={{
          flex: 1,
          width: '100%',
          maxWidth: 1320,
          margin: '0 auto',
          padding: '1.5rem 1.25rem 2.5rem',
          boxSizing: 'border-box',
        }}
      >
        <Outlet />
      </main>
    </div>
  );
}
