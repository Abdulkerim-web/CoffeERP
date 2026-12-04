import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { useState, useEffect, useRef } from 'react'
import api from '../lib/api'
import { NOTIF_TYPE_CONFIG, getNotificationOutcomeBadge, getNotificationTargetRoute } from '../lib/notificationNav'

const NAV_CUSTOMER = [
  {
    section: 'CUSTOMER PORTAL',
    links: [
      { to: '/customer-portal/dashboard', icon: '🏠', label: 'Dashboard' },
      { to: '/customer-portal/catalog',   icon: '☕', label: 'Coffee Catalog' },
      { to: '/customer-portal/orders',    icon: '📦', label: 'My Orders' },
      { to: '/customer-portal/invoices',  icon: '🧾', label: 'Invoices' },
      { to: '/notifications',             icon: '🔔', label: 'Notifications' },
      { to: '/customer-portal/profile',   icon: '👤', label: 'My Profile' },
    ],
  },
];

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
      { to: '/green-preparation', icon: '🌿', label: 'Green Prep & Handover' },
      { to: '/roasted-receiving', icon: '☕', label: 'Roasted Receiving' },
      { to: '/fulfillment',       icon: '📦', label: 'Order Fulfillment' },
      { to: '/inventory',         icon: '🏭', label: 'Stock & Lots' },
      { to: '/packaging',         icon: '📦', label: 'Packaging & FG' },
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
      { to: '/hr',            icon: '🕒', label: 'My Attendance & Leave' },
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
      { to: '/hr',              icon: '🕒', label: 'My Attendance & Leave' },
      { to: '/notifications',   icon: '🔔', label: 'Notifications' },
    ],
  },
];

const NAV_DRIVER = [
  {
    section: 'DELIVERIES',
    links: [
      { to: '/delivery',      icon: '🚚', label: 'My Deliveries' },
    ],
  },
  {
    section: 'SYSTEM',
    links: [
      { to: '/hr',            icon: '🕒', label: 'My Attendance & Leave' },
      { to: '/notifications', icon: '🔔', label: 'Notifications' },
    ],
  },
];

const NAV_ROASTER = [
  {
    section: 'ROASTING WORKSPACE',
    links: [
      { to: '/roaster-dashboard', icon: '🔥', label: 'Roaster Dashboard' },
      { to: '/roasting',          icon: '☕', label: 'Roasting Operations' },
      { to: '/machines',          icon: '⚙️', label: 'Roasting Machines' },
      { to: '/yield-loss',        icon: '📉', label: 'Yield & Loss' },
    ],
  },
  {
    section: 'INVENTORY & HANDOFF',
    links: [
      { to: '/inventory',         icon: '🌿', label: 'Coffee Stock & Lots' },
    ],
  },
  {
    section: 'SYSTEM',
    links: [
      { to: '/hr',                icon: '🕒', label: 'My Attendance & Leave' },
      { to: '/notifications',     icon: '🔔', label: 'Notifications' },
    ],
  },
];

const NAV_ACCOUNTANT = [
  {
    section: 'ACCOUNTANT WORKSPACE',
    links: [
      { to: '/notifications', icon: '🔔', label: 'Notifications' },
      { to: '/finance',       icon: '💼', label: 'Finance' },
      { to: '/hr',            icon: '🕒', label: 'Attendance & Leave' },
      { to: '/orders',        icon: '📋', label: 'Orders (View Only)' },
    ],
  },
];

const NAV = [
  {
    section: 'ALERTS & ACTIONS',
    links: [
      { to: '/notifications', icon: '🔔', label: 'Notifications' },
    ],
  },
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
      // Green Prep & Handover is strictly STORE_KEEPER-only (see NAV_STOREKEEPER)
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
      { to: '/fulfillment',   icon: '📦', label: 'Order Fulfillment' },
      { to: '/customers',     icon: '👥', label: 'Customers' },
      { to: '/sales-representatives', icon: '🤝', label: 'Sales Representatives' },
      { to: '/customer-registrations', icon: '📝', label: 'Registration Requests' },
      { to: '/delivery',      icon: '🚛', label: 'Delivery' },
      { to: '/payments',      icon: '💳', label: 'Payments' },
      { to: '/coffee-pricing',icon: '💰', label: 'Coffee Pricing' },
    ],
  },
  {
    section: 'FINANCE',
    links: [
      { to: '/banking',       icon: '🏦', label: 'Banking' },
      { to: '/expenses',      icon: '💰', label: 'Expenses' },
      { to: '/general-materials', icon: '📦', label: 'General Materials' },
      { to: '/payroll',       icon: '💵', label: 'Payroll' },
      { to: '/sales-commissions', icon: '🧾', label: 'Sales Commission' },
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
    '/finance':      '💼 Finance Workspace',
    '/orders':       'Sales Orders',
    '/green-preparation': '🌿 Green Coffee Preparation & Handover',
    '/roasted-receiving': '☕ Roasted Coffee Receiving & Custody',
    '/fulfillment':  '📦 Order Fulfillment & Handover',
    '/customers':    'Customers',
    '/sales-representatives': 'Sales Representatives',
    '/sales-commissions': 'Sales Commission Management',
    '/customer-registrations': 'Customer Registration Requests',
    '/coffee-pricing': '💰 Coffee Pricing Management',
    '/portal-admin': '💰 Coffee Pricing Management',
    '/suppliers':    'Suppliers',
    '/procurement':  'Procurement',
    '/receiving':    'Receiving & GRN',
    '/inventory':    'Inventory & Stock',
    '/quality':      'Quality Control',
    '/users':        'Employees',
    '/reports':      'Reports & Analytics',
    '/expenses':     'Expenses',
    '/general-materials': '📦 General Materials & Consumables',
    '/approvals':    'Approvals',
    '/ai-assistant': '🤖 AI Assistant',
    '/machines':     'Machines & Equipment',
    '/roasting':     'Roasting Jobs',
    // '/processing':   'Green Coffee Processing',  // DEPRECATED: Phase 2C
    '/packaging':    '📦 Packaging Operations & Finished Goods',
    '/delivery':     'Delivery Management',
    '/banking':      'Banking & Transactions',
    '/payroll':      'Payroll Management',
    '/hr':           'HR · Smart Attendance & Leave',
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
    '/roaster-dashboard': '🔥 Roaster Production Workspace',
    '/customer-portal/dashboard': '🏠 Customer Dashboard',
    '/customer-portal/catalog':   '☕ Coffee Catalog',
    '/customer-portal/orders':    '📦 My Orders',
    '/customer-portal/orders/new':'+ Place Order',
    '/customer-portal/invoices':  '🧾 Invoices',
    '/customer-portal/profile':   '👤 My Profile',
  }
  return map[pathname] ?? (pathname.startsWith('/customer-portal/orders/') ? '📦 Order Details' : 'Design Flavor Coffee ERP')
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
  const [notifOpen, setNotifOpen] = useState(false)
  const [recentNotifs, setRecentNotifs] = useState<any[]>([])
  const [pendingRegCount, setPendingRegCount] = useState(0)
  const notifRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const openNotifDropdown = async () => {
    const next = !notifOpen
    setNotifOpen(next)
    if (next) {
      try {
        const r = await api.get('/notifications', { params: { limit: 8 } })
        const list = Array.isArray(r.data?.data) ? r.data.data : (r.data?.data?.data ?? [])
        setRecentNotifs(list)
        const unreadInList = list.filter((n: any) => !n.isRead).length
        if (unreadInList > notifCount) setNotifCount(unreadInList)
      } catch {}
    }
  }

  const markAllNotifsRead = async () => {
    try {
      await api.put('/notifications/read-all')
      setRecentNotifs(prev => prev.map(n => ({ ...n, isRead: true })))
      setNotifCount(0)
      window.dispatchEvent(new Event('notifications:updated'))
    } catch {}
  }

  // Determine which navigation to use based on user role
  const navigation = user?.role === 'SUPPLIER' 
    ? NAV_SUPPLIER 
    : user?.role === 'QUALITY_INSPECTOR' 
    ? NAV_QC 
    : user?.role === 'STORE_KEEPER'
    ? NAV_STOREKEEPER
    : user?.role === 'DELIVERY_DRIVER'
    ? NAV_DRIVER
    : user?.role === 'HEAD_ROASTER'
    ? NAV_ROASTER
    : user?.role === 'ACCOUNTANT'
    ? NAV_ACCOUNTANT
    : user?.role === 'CUSTOMER'
    ? NAV_CUSTOMER
    : NAV;

  useEffect(() => {
    if (!user?.id) return
    const fetchCount = async () => {
      try {
        const r = await api.get('/notifications/count')
        setNotifCount(r.data?.data?.count ?? r.data?.data?.unread ?? 0)
      } catch {}
      if (user?.role === 'GENERAL_MANAGER' || user?.role === 'OPERATIONS_MANAGER') {
        try {
          const r2 = await api.get('/customer-registrations/pending-count')
          setPendingRegCount(r2.data?.data?.count ?? 0)
        } catch {}
      }
    }
    fetchCount()
    const onUpdated = () => { fetchCount() }
    window.addEventListener('notifications:updated', onUpdated)
    // Poll every 30s instead of 15s; do NOT include location.pathname to
    // avoid duplicate calls on every route navigation.
    const iv = setInterval(fetchCount, 30000)
    return () => {
      clearInterval(iv)
      window.removeEventListener('notifications:updated', onUpdated)
    }
  }, [user?.id, user?.role])

  return (
    <div className="app-layout">
      {/* ── Sidebar ── */}
      <aside className="sidebar">
        {/* Logo */}
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">☕</div>
          <div className="sidebar-logo-text">
            <strong>CoffeeERP</strong>
            {user?.role === 'CUSTOMER'
              ? <span className="pro-badge" style={{ background: '#6b3a1f' }}>BUYER</span>
              : <span className="pro-badge">PRO</span>
            }
          </div>
        </div>
        {user?.role === 'CUSTOMER' && (
          <div style={{ margin: '0 12px 8px', background: 'linear-gradient(135deg,#6b3a1f,#3d1a00)', borderRadius: 8, padding: '8px 12px', fontSize: 12, color: '#fdf0e0', fontWeight: 600, textAlign: 'center', letterSpacing: 0.5 }}>
            Customer Ordering Portal
          </div>
        )}

        {/* User */}
        <div className="sidebar-user">
          <div className="sidebar-avatar">{initials(user?.name ?? 'U')}</div>
          <div className="sidebar-user-info">
            <div className="name">{user?.name}</div>
            <div className="role">{user?.role?.replace(/_/g, ' ')}</div>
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
                  {link.to === '/notifications' && notifCount > 0 && (
                    <span
                      className="sidebar-badge red"
                      style={{ background: '#ef4444', color: '#fff', fontWeight: 800, marginLeft: 'auto' }}
                    >
                      {notifCount > 99 ? '99+' : notifCount}
                    </span>
                  )}
                  {link.to === '/customer-registrations' && pendingRegCount > 0 && (
                    <span className="sidebar-badge amber" style={{ background: '#f59e0b', color: '#111', fontWeight: 800 }}>
                      {pendingRegCount}
                    </span>
                  )}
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
            <div ref={notifRef} style={{ position: 'relative' }}>
              <div className="topbar-icon-btn" onClick={openNotifDropdown} style={{ cursor:'pointer', position:'relative' }} title="Notifications">
                🔔
                {notifCount > 0 && (
                  <span className="notif-badge" style={{ background:'#ef4444', color:'#fff', fontSize:9, fontWeight:800, padding:'1px 5px', borderRadius:10, position:'absolute', top:-4, right:-4, minWidth:16, textAlign:'center' }}>
                    {notifCount > 99 ? '99+' : notifCount}
                  </span>
                )}
              </div>
              {notifOpen && (
                <div style={{ position:'absolute', right:0, top:'calc(100% + 8px)', width:'min(360px, calc(100vw - 24px))', maxHeight:440, overflowY:'auto', background:'var(--bg-card, #141829)', border:'1px solid var(--border2, rgba(255,255,255,0.14))', borderRadius:12, boxShadow:'0 12px 32px rgba(0,0,0,0.55)', zIndex:999, padding:10 }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', gap:8, padding:'6px 8px 10px', borderBottom:'1px solid rgba(255,255,255,0.08)' }}>
                    <span style={{ fontWeight:800, fontSize:13, color:'var(--text-1)' }}>Notifications ({notifCount} unread)</span>
                    <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                      {notifCount > 0 && (
                        <button type="button" onClick={markAllNotifsRead} style={{ background:'none', border:'none', color:'#10b981', fontSize:11, fontWeight:700, cursor:'pointer' }}>Mark all read</button>
                      )}
                      <button type="button" onClick={() => { setNotifOpen(false); navigate('/notifications') }} style={{ background:'none', border:'none', color:'#a5b4fc', fontSize:11, fontWeight:700, cursor:'pointer' }}>View all →</button>
                    </div>
                  </div>
                  {recentNotifs.length === 0 ? (
                    <div style={{ padding:'22px 10px', textAlign:'center', fontSize:12, color:'var(--text-2)' }}>No recent notifications</div>
                  ) : (
                    <div style={{ display:'flex', flexDirection:'column', gap:6, marginTop:8 }}>
                      {recentNotifs.map((n: any) => {
                        const cfg = NOTIF_TYPE_CONFIG[n.type] || NOTIF_TYPE_CONFIG.GENERAL
                        const outcome = getNotificationOutcomeBadge(n)
                        const target = getNotificationTargetRoute(n, user?.role)
                        return (
                          <div key={n.id} onClick={async () => {
                            if (!n.isRead) {
                              try {
                                await api.put(`/notifications/${n.id}/read`);
                                setRecentNotifs(prev => prev.map(item => item.id === n.id ? { ...item, isRead: true } : item));
                                setNotifCount(c => Math.max(0, c - 1));
                                window.dispatchEvent(new Event('notifications:updated'));
                              } catch {}
                            }
                            setNotifOpen(false)
                            navigate(target || '/notifications')
                          }} style={{ padding:'9px 10px', borderRadius:8, cursor:'pointer', background: n.isRead ? 'rgba(255,255,255,0.025)' : 'rgba(99,102,241,0.12)', border: n.isRead ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(99,102,241,0.32)' }}>
                            <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:3 }}>
                              <span>{cfg.icon}</span>
                              {!n.isRead && <span style={{ width:7, height:7, borderRadius:'50%', background:'#6366f1', flexShrink:0 }} />}
                              <span style={{ fontSize:12, fontWeight: n.isRead ? 600 : 800, color:'var(--text-1)', flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{n.title}</span>
                              {outcome && <span style={{ fontSize:9, fontWeight:700, padding:'1px 6px', borderRadius:10, background:outcome.bg, color:outcome.color, flexShrink:0 }}>{outcome.label}</span>}
                            </div>
                            <div style={{ fontSize:11, color:'var(--text-2)', lineHeight:1.45, display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical', overflow:'hidden' }}>{n.message}</div>
                            {n.createdAt && (
                              <div style={{ fontSize:10, color:'var(--text-3)', marginTop:4 }}>{new Date(n.createdAt).toLocaleString()}</div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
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
