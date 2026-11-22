import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { useState, useEffect } from 'react'
import api from '../lib/api'

const NAV_SUPPLIER = [
  {
    section: 'SUPPLIER PORTAL',
    links: [
      { to: '/supplier-portal',  icon: '🏠', label: 'My Portal' },
    ],
  },
];

const NAV_STOREKEEPER = [
  {
    section: 'RECEIVING WORKFLOW',
    links: [
      { to: '/receiving',       icon: '📥', label: 'Receiving & GRN' },
      { to: '/procurement',     icon: '📄', label: 'Purchase Orders' },
    ],
  },
  {
    section: 'INVENTORY & PRODUCTION',
    links: [
      { to: '/inventory',       icon: '🏭', label: 'Stock & Lots' },
      { to: '/packaging',       icon: '📦', label: 'Packaging & FG' },
    ],
  },
  {
    section: 'REFERENCE',
    links: [
      { to: '/suppliers',       icon: '🤝', label: 'Suppliers' },
    ],
  },
  {
    section: 'SYSTEM',
    links: [
      { to: '/notifications',   icon: '🔔', label: 'Notifications' },
    ],
  },
];

const NAV_QC = [
  {
    section: 'QC OPERATIONS',
    links: [
      { to: '/qc-dashboard',    icon: '🔬', label: 'QC Dashboard' },
      { to: '/qc-inspections',  icon: '📋', label: 'My Inspections' },
      { to: '/receiving',       icon: '📥', label: 'Receiving Records' },
    ],
  },
  {
    section: 'REFERENCE',
    links: [
      { to: '/suppliers',       icon: '🤝', label: 'Suppliers' },
      { to: '/inventory',       icon: '🏭', label: 'Stock & Lots' },
    ],
  },
  {
    section: 'SYSTEM',
    links: [
      { to: '/notifications',   icon: '🔔', label: 'Notifications' },
    ],
  },
];

const NAV = [
  {
    section: 'OVERVIEW',
    links: [
      { to: '/dashboard',     icon: '⊞',  label: 'Dashboard' },
      { to: '/reports',       icon: '📈', label: 'Analytics' },
      { to: '/ai-assistant',  icon: '🤖', label: 'AI Assistant' },
    ],
  },
  {
    section: 'SOURCING',
    links: [
      { to: '/procurement',   icon: '🛒', label: 'Procurement' },
      { to: '/receiving',     icon: '📥', label: 'Receiving' },
      { to: '/suppliers',     icon: '🤝', label: 'Suppliers' },
      { to: '/quality',       icon: '🔬', label: 'Quality Control' },
    ],
  },
  {
    section: 'PRODUCTION',
    links: [
      // { to: '/processing',    icon: '🌿', label: 'Processing' },  // DEPRECATED: Phase 2C
      { to: '/roasting',      icon: '🔥', label: 'Roasting' },
      { to: '/grinding',      icon: '☕', label: 'Grinding' },
      { to: '/packaging',     icon: '📦', label: 'Packaging' },
      { to: '/yield-loss',    icon: '📉', label: 'Yield Loss' },
      { to: '/machines',      icon: '⚙️', label: 'Machines' },
    ],
  },
  {
    section: 'INVENTORY',
    links: [
      { to: '/inventory',     icon: '🏭', label: 'Stock & Lots' },
    ],
  },
  {
    section: 'COMMERCE',
    links: [
      { to: '/orders',        icon: '📋', label: 'Sales Orders' },
      { to: '/customers',     icon: '👥', label: 'Customers' },
      { to: '/delivery',      icon: '🚛', label: 'Delivery' },
      { to: '/payments',      icon: '💳', label: 'Payments' },
    ],
  },
  {
    section: 'FINANCE',
    links: [
      { to: '/banking',       icon: '🏦', label: 'Banking' },
      { to: '/expenses',      icon: '💰', label: 'Expenses' },
      { to: '/payroll',       icon: '💵', label: 'Payroll' },
    ],
  },
  {
    section: 'HUMAN RESOURCES',
    links: [
      { to: '/users',         icon: '👤', label: 'Employees' },
      { to: '/hr',            icon: '📅', label: 'Leave & Attendance' },
    ],
  },
  {
    section: 'SYSTEM',
    links: [
      { to: '/monitoring',    icon: '📊', label: 'Monitoring' },
      { to: '/performance',   icon: '⚡', label: 'Performance' },
      { to: '/mfa-setup',     icon: '🔐', label: 'MFA Setup' },
      { to: '/encryption',    icon: '🔒', label: 'Encryption' },
      { to: '/advanced-reporting', icon: '📈', label: 'Advanced Reporting' },
      { to: '/workflow-automation', icon: '🔄', label: 'Workflow Automation' },
      { to: '/approvals',     icon: '✅', label: 'Approvals' },
      { to: '/notifications', icon: '🔔', label: 'Notifications' },
      { to: '/audit',         icon: '📝', label: 'Audit Trail' },
      { to: '/currencies',    icon: '💱', label: 'Currencies' },
      { to: '/settings',      icon: '⚙️', label: 'Settings' },
    ],
  },
]
function initials(name: string) {
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
}

function getTitle(pathname: string) {
  const map: Record<string, string> = {
    '/dashboard':    'Manager Dashboard',
    '/orders':       'Sales Orders',
    '/customers':    'Customers',
    '/suppliers':    'Suppliers',
    '/procurement':  'Procurement',
    '/receiving':    'Receiving & GRN',
    '/inventory':    'Inventory & Stock',
    '/quality':      'Quality Control',
    '/users':        'Employees',
    '/reports':      'Reports & Analytics',
    '/expenses':     'Expenses',
    '/approvals':    'Approvals',
    '/ai-assistant': '🤖 AI Assistant',
    '/machines':     'Machines & Equipment',
    '/roasting':     'Roasting Jobs',
    // '/processing':   'Green Coffee Processing',  // DEPRECATED: Phase 2C
    '/packaging':    '📦 Packaging Operations & Finished Goods',
    '/delivery':     'Delivery Management',
    '/banking':      'Banking & Transactions',
    '/payroll':      'Payroll Management',
    '/hr':           'HR · Leave & Attendance',
    '/audit':          'Audit Trail',
    '/yield-loss':     '📉 Yield Loss Tracking',
    '/bi-dashboard':    '📊 BI Dashboard',
    '/farm-map':        '🗺️ Farm & Origin Map',
    '/roles':           '🔐 Roles & Permissions',
    '/payments':       '💳 Customer Payments',
    '/notifications':  '🔔 Notifications',
    '/currencies':     '💱 Currency Management',
    '/settings':       '⚙️ Settings',
    '/monitoring':     '📊 System Monitoring',
    '/performance':    '⚡ Performance Optimization',
    '/mfa-setup':      '🔐 Multi-Factor Authentication',
    '/encryption':     '🔒 Encryption & Security',
    '/advanced-reporting': '📈 Advanced Reporting & Business Intelligence',
    '/workflow-automation': '🔄 Workflow Automation & Integration',
    '/qc-dashboard':    '🔬 Quality Control Dashboard',
    '/qc-inspections':  '📋 My Inspections',
  }
  return map[pathname] ?? 'Design Flavor Coffee ERP'
}

function getSubtitle() {
  const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December']
  const now = new Date()
  const h = now.getHours()
  const greeting = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  return `${days[now.getDay()]}, ${months[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()} · ${greeting} 👋`
}

export default function Layout() {
  const { user, logout } = useAuthStore()
  const location = useLocation()
  const navigate = useNavigate()
  const [notifCount, setNotifCount] = useState(0)

  // Determine which navigation to use based on user role
  const navigation = user?.role === 'SUPPLIER' 
    ? NAV_SUPPLIER 
    : user?.role === 'QUALITY_INSPECTOR' 
    ? NAV_QC 
    : user?.role === 'STORE_KEEPER'
    ? NAV_STOREKEEPER
    : NAV;

  useEffect(() => {
    const fetchCount = async () => {
      try {
        const r = await api.get('/notifications/count')
        setNotifCount(r.data?.data?.unread ?? 0)
      } catch {}
    }
    fetchCount()
    const iv = setInterval(fetchCount, 30000)
    return () => clearInterval(iv)
  }, [])

  return (
    <div className="app-layout">
      {/* ── Sidebar ── */}
      <aside className="sidebar">
        {/* Logo */}
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">☕</div>
          <div className="sidebar-logo-text">
            <strong>CoffeeERP</strong>
            <span className="pro-badge">PRO</span>
          </div>
        </div>

        {/* User */}
        <div className="sidebar-user">
          <div className="sidebar-avatar">{initials(user?.name ?? 'U')}</div>
          <div className="sidebar-user-info">
            <div className="name">{user?.name}</div>
            <div className="role">{user?.role?.replace(/_/g, ' ')} · 11px</div>
          </div>
        </div>

        {/* Nav */}
        <nav className="sidebar-nav">
          {navigation.map(group => (
            <div key={group.section}>
              <span className="sidebar-section-label">{group.section}</span>
              {group.links.map(link => (
                <NavLink
                  key={link.to + link.label}
                  to={link.to}
                  className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
                >
                  <span className="sidebar-link-icon">{link.icon}</span>
                  {link.label}
                  {(link as any).badge && (
                    <span className={`sidebar-badge ${(link as any).badge.color}`}>
                      {(link as any).badge.count}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        {/* Footer */}
        <div className="sidebar-footer">
          <div className="sidebar-version">v2.0.1</div>
          <div className="sidebar-logout" onClick={() => logout()}>
            <span>⇤</span> Logout
          </div>
        </div>
      </aside>

      {/* ── Main ── */}
      <div className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <div className="topbar-title">{getTitle(location.pathname)}</div>
            <div className="topbar-subtitle">{getSubtitle()}</div>
          </div>

          <div className="topbar-search">
            <span style={{ color: 'var(--text-3)', fontSize: 13 }}>🔍</span>
            <input placeholder="Search anything..." />
          </div>

          <div className="topbar-actions">
            <div className="topbar-icon-btn" onClick={() => navigate('/notifications')} style={{ cursor:'pointer', position:'relative' }}>
              🔔
              {notifCount > 0 && (
                <span className="notif-badge" style={{ background:'#ef4444', color:'#fff', fontSize:9, fontWeight:800, padding:'1px 5px', borderRadius:10, position:'absolute', top:-4, right:-4, minWidth:16, textAlign:'center' }}>
                  {notifCount > 99 ? '99+' : notifCount}
                </span>
              )}
            </div>
            <div className="topbar-avatar" title={`${user?.name} - Click to logout`} onClick={() => logout()}>
              {initials(user?.name ?? 'U')}
            </div>
          </div>
        </header>

        <div className="page-container animate-fadeUp">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
