import { useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from './store/authStore'
import Layout from './components/Layout'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import OrdersPage from './pages/OrdersPage'
import CustomersPage from './pages/CustomersPage'
import SuppliersPage from './pages/SuppliersPage'
import SupplierDetailPage from './pages/SupplierDetailPage'
import InventoryPage from './pages/InventoryPage'
import QualityPage from './pages/QualityPage'
import ReceivingPage from './pages/ReceivingPage'
import ProcurementPage from './pages/ProcurementPage'
import UsersPage from './pages/UsersPage'
import ReportsPage from './pages/ReportsPage'
import ExpensesPage from './pages/ExpensesPage'
import ApprovalsPage from './pages/ApprovalsPage'
import AiAssistantPage from './pages/AiAssistantPage'
import MachinesPage from './pages/MachinesPage'
import RoastingPage from './pages/RoastingPage'
import GrindingPage from './pages/GrindingPage'
// import ProcessingPage from './pages/ProcessingPage'  // DEPRECATED: Phase 2C - Module disabled
import PackagingPage from './pages/PackagingPage'
import RoastedReceivingPage from './pages/RoastedReceivingPage'
import DeliveryPage from './pages/DeliveryPage'
import BankingPage from './pages/BankingPage'
import PayrollPage from './pages/PayrollPage'
import HrPage from './pages/HrPage'
import AuditPage from './pages/AuditPage'
import NotificationsPage from './pages/NotificationsPage'
import PaymentsPage from './pages/PaymentsPage'
import GeneralMaterialsPage from './pages/GeneralMaterialsPage'
import FulfillmentWorkspacePage from './pages/FulfillmentWorkspacePage'
import SettingsPage from './pages/SettingsPage'
import YieldLossPage from './pages/YieldLossPage'
import BiDashboardPage from './pages/BiDashboardPage'
import FarmMapPage from './pages/FarmMapPage'
import RolesPage from './pages/RolesPage'
import AlertRulesPage from './pages/AlertRulesPage'
import ScheduledReportsPage from './pages/ScheduledReportsPage'
import CurrenciesPage from './pages/CurrenciesPage'
import { MonitoringPage } from './pages/MonitoringPage'
import { PerformancePage } from './pages/PerformancePage'
import { MfaSetupPage } from './pages/MfaSetupPage'
import { EncryptionPage } from './pages/EncryptionPage'
import { AdvancedReportingPage } from './pages/AdvancedReportingPage'
import { WorkflowAutomationPage } from './pages/WorkflowAutomationPage'
import SupplierPortalPage from './pages/SupplierPortalPage'
import QCDashboardPage from './pages/QCDashboardPage'
import QCInspectionsPage from './pages/QCInspectionsPage'
import RoasterDashboardPage from './pages/RoasterDashboardPage'
import GreenPreparationPage from './pages/GreenPreparationPage'
// Customer Portal pages (embedded in ERP)
import CustomerDashboardPage from './pages/portal/CustomerDashboardPage'
import CustomerCatalogPage from './pages/portal/CustomerCatalogPage'
import CustomerOrdersPage from './pages/portal/CustomerOrdersPage'
import CustomerOrderDetailPage from './pages/portal/CustomerOrderDetailPage'
import CustomerPlaceOrderPage from './pages/portal/CustomerPlaceOrderPage'
import CustomerInvoicesPage from './pages/portal/CustomerInvoicesPage'
import CustomerProfilePage from './pages/portal/CustomerProfilePage'
import PortalAdminPage from './pages/PortalAdminPage'
import CustomerRegisterPage from './pages/CustomerRegisterPage'
import RegistrationStatusPage from './pages/RegistrationStatusPage'
import CustomerRegistrationsPage from './pages/CustomerRegistrationsPage'
import SalesRepresentativesPage from './pages/SalesRepresentativesPage'
import SalesRepresentativeDetailPage from './pages/SalesRepresentativeDetailPage'
import SalesCommissionsPage from './pages/SalesCommissionsPage'
import RepPortalLayout from './components/RepPortalLayout'
import RepDashboardPage from './pages/rep-portal/RepDashboardPage'
import RepCustomersPage from './pages/rep-portal/RepCustomersPage'
import RepSalesPage from './pages/rep-portal/RepSalesPage'
import RepEarningsPage from './pages/rep-portal/RepEarningsPage'
import RepProfilePage from './pages/rep-portal/RepProfilePage'
import FinanceWorkspacePage from './pages/FinanceWorkspacePage'

function RequireAuth({ children }: { children: React.ReactNode }) {
  const token = useAuthStore(s => s.token)
  const user = useAuthStore(s => s.user)
  if (!token) return <Navigate to="/login" replace />
  if (!user) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0b0d14', flexDirection: 'column', gap: 16 }}>
        <div style={{ width: 36, height: 36, border: '3px solid rgba(99,102,241,0.3)', borderTopColor: '#6366f1', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
        <div style={{ color: '#8b92b2', fontSize: 13 }}>Loading workspace…</div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    )
  }
  return <>{children}</>
}

function DefaultRedirect() {
  const user = useAuthStore(s => s.user)
  if (user?.role === 'CUSTOMER') return <Navigate to="/customer-portal/dashboard" replace />
  if (user?.role === 'SALES_REP') return <Navigate to="/rep-portal/dashboard" replace />
  if (user?.role === 'STORE_KEEPER') return <Navigate to="/receiving" replace />
  if (user?.role === 'DELIVERY_DRIVER') return <Navigate to="/delivery" replace />
  if (user?.role === 'HEAD_ROASTER') return <Navigate to="/roaster-dashboard" replace />
  if (user?.role === 'ACCOUNTANT') return <Navigate to="/finance" replace />
  return <Navigate to="/dashboard" replace />
}

function RequireSalesRep({ children }: { children: React.ReactNode }) {
  const user = useAuthStore(s => s.user)
  if (user?.role !== 'SALES_REP') {
    return <DefaultRedirect />
  }
  return <>{children}</>
}

function RequireStorekeeper({ children }: { children: React.ReactNode }) {
  const user = useAuthStore(s => s.user)
  if (user?.role !== 'STORE_KEEPER') {
    return <DefaultRedirect />
  }
  return <>{children}</>
}

function RestrictRoles({ blocked, children }: { blocked: string[]; children: React.ReactNode }) {
  const user = useAuthStore(s => s.user)
  if (user?.role && blocked.includes(user.role)) {
    return <DefaultRedirect />
  }
  return <>{children}</>
}

export default function App() {
  const loadMe = useAuthStore(s => s.loadMe)
  useEffect(() => { loadMe() }, [])

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<CustomerRegisterPage />} />
      <Route path="/registration-status" element={<RegistrationStatusPage />} />
      {/* ── Dedicated Sales Representative Portal ── */}
      <Route
        path="/rep-portal"
        element={
          <RequireAuth>
            <RequireSalesRep>
              <RepPortalLayout />
            </RequireSalesRep>
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="/rep-portal/dashboard" replace />} />
        <Route path="dashboard" element={<RepDashboardPage />} />
        <Route path="customers" element={<RepCustomersPage />} />
        <Route path="sales" element={<RepSalesPage />} />
        <Route path="earnings" element={<RepEarningsPage />} />
        <Route path="profile" element={<RepProfilePage />} />
      </Route>
      <Route
        path="/"
        element={
          <RequireAuth>
            <RestrictRoles blocked={['SALES_REP']}>
              <Layout />
            </RestrictRoles>
          </RequireAuth>
        }
      >
        <Route index element={<DefaultRedirect />} />
        <Route path="dashboard" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><DashboardPage /></RestrictRoles>} />
        <Route path="finance" element={<RestrictRoles blocked={['HEAD_ROASTER', 'CUSTOMER', 'DELIVERY_DRIVER', 'QUALITY_INSPECTOR', 'STORE_KEEPER', 'SUPPLIER']}><FinanceWorkspacePage /></RestrictRoles>} />
        <Route path="roaster-dashboard" element={<RestrictRoles blocked={['ACCOUNTANT']}><RoasterDashboardPage /></RestrictRoles>} />
        <Route path="green-preparation" element={<RequireStorekeeper><GreenPreparationPage /></RequireStorekeeper>} />
        <Route path="orders" element={<RestrictRoles blocked={['HEAD_ROASTER']}><OrdersPage /></RestrictRoles>} />
        <Route path="customers" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><CustomersPage /></RestrictRoles>} />
        <Route path="suppliers" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><SuppliersPage /></RestrictRoles>} />
        <Route path="suppliers/:id" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><SupplierDetailPage /></RestrictRoles>} />
        <Route path="inventory" element={<RestrictRoles blocked={['ACCOUNTANT']}><InventoryPage /></RestrictRoles>} />
        <Route path="receiving" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><ReceivingPage /></RestrictRoles>} />
        <Route path="procurement" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><ProcurementPage /></RestrictRoles>} />
        <Route path="quality" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><QualityPage /></RestrictRoles>} />
        <Route path="users" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><UsersPage /></RestrictRoles>} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="expenses" element={<RestrictRoles blocked={['HEAD_ROASTER']}><ExpensesPage /></RestrictRoles>} />
        <Route path="approvals" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><ApprovalsPage /></RestrictRoles>} />
        <Route path="ai-assistant" element={<RestrictRoles blocked={['ACCOUNTANT']}><AiAssistantPage /></RestrictRoles>} />
        <Route path="machines" element={<RestrictRoles blocked={['ACCOUNTANT']}><MachinesPage /></RestrictRoles>} />
        <Route path="roasting" element={<RestrictRoles blocked={['ACCOUNTANT']}><RoastingPage /></RestrictRoles>} />
        <Route path="grinding" element={<RestrictRoles blocked={['ACCOUNTANT']}><GrindingPage /></RestrictRoles>} />
        {/* <Route path="processing" element={<ProcessingPage />} /> */}  {/* DEPRECATED: Phase 2C */}
        <Route path="packaging" element={<RestrictRoles blocked={['ACCOUNTANT', 'HEAD_ROASTER']}><PackagingPage /></RestrictRoles>} />
        <Route path="roasted-receiving" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><RoastedReceivingPage /></RestrictRoles>} />
        <Route path="delivery" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><DeliveryPage /></RestrictRoles>} />
        <Route path="banking" element={<RestrictRoles blocked={['HEAD_ROASTER']}><BankingPage /></RestrictRoles>} />
        <Route path="payroll" element={<RestrictRoles blocked={['HEAD_ROASTER']}><PayrollPage /></RestrictRoles>} />
        <Route path="hr" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><HrPage /></RestrictRoles>} />
        <Route path="audit" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><AuditPage /></RestrictRoles>} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="payments" element={<RestrictRoles blocked={['HEAD_ROASTER']}><PaymentsPage /></RestrictRoles>} />
        <Route path="general-materials" element={<RestrictRoles blocked={['HEAD_ROASTER']}><GeneralMaterialsPage /></RestrictRoles>} />
        <Route path="fulfillment" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><FulfillmentWorkspacePage /></RestrictRoles>} />
        <Route path="settings" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><SettingsPage /></RestrictRoles>} />
        <Route path="yield-loss" element={<RestrictRoles blocked={['ACCOUNTANT']}><YieldLossPage /></RestrictRoles>} />
        <Route path="bi-dashboard" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><BiDashboardPage /></RestrictRoles>} />
        <Route path="farm-map" element={<RestrictRoles blocked={['ACCOUNTANT']}><FarmMapPage /></RestrictRoles>} />
        <Route path="roles" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><RolesPage /></RestrictRoles>} />
        <Route path="alert-rules" element={<RestrictRoles blocked={['ACCOUNTANT']}><AlertRulesPage /></RestrictRoles>} />
        <Route path="scheduled-reports" element={<RestrictRoles blocked={['ACCOUNTANT']}><ScheduledReportsPage /></RestrictRoles>} />
        <Route path="currencies" element={<CurrenciesPage />} />
        <Route path="monitoring" element={<RestrictRoles blocked={['ACCOUNTANT']}><MonitoringPage /></RestrictRoles>} />
        <Route path="performance" element={<RestrictRoles blocked={['ACCOUNTANT']}><PerformancePage /></RestrictRoles>} />
        <Route path="mfa-setup" element={<RestrictRoles blocked={['ACCOUNTANT']}><MfaSetupPage /></RestrictRoles>} />
        <Route path="encryption" element={<RestrictRoles blocked={['ACCOUNTANT']}><EncryptionPage /></RestrictRoles>} />
        <Route path="advanced-reporting" element={<RestrictRoles blocked={['ACCOUNTANT']}><AdvancedReportingPage /></RestrictRoles>} />
        <Route path="workflow-automation" element={<RestrictRoles blocked={['ACCOUNTANT']}><WorkflowAutomationPage /></RestrictRoles>} />
        <Route path="supplier-portal" element={<RestrictRoles blocked={['ACCOUNTANT']}><SupplierPortalPage /></RestrictRoles>} />
        <Route path="qc-dashboard" element={<RestrictRoles blocked={['ACCOUNTANT']}><QCDashboardPage /></RestrictRoles>} />
        <Route path="qc-inspections" element={<RestrictRoles blocked={['ACCOUNTANT']}><QCInspectionsPage /></RestrictRoles>} />
        {/* ── Customer Ordering Portal (embedded) ── */}
        <Route path="customer-portal/dashboard" element={<RestrictRoles blocked={['ACCOUNTANT']}><CustomerDashboardPage /></RestrictRoles>} />
        <Route path="customer-portal/catalog" element={<RestrictRoles blocked={['ACCOUNTANT']}><CustomerCatalogPage /></RestrictRoles>} />
        <Route path="customer-portal/orders" element={<RestrictRoles blocked={['ACCOUNTANT']}><CustomerOrdersPage /></RestrictRoles>} />
        <Route path="customer-portal/orders/new" element={<RestrictRoles blocked={['ACCOUNTANT']}><CustomerPlaceOrderPage /></RestrictRoles>} />
        <Route path="customer-portal/orders/:id" element={<RestrictRoles blocked={['ACCOUNTANT']}><CustomerOrderDetailPage /></RestrictRoles>} />
        <Route path="customer-portal/invoices" element={<RestrictRoles blocked={['ACCOUNTANT']}><CustomerInvoicesPage /></RestrictRoles>} />
        <Route path="customer-portal/profile" element={<RestrictRoles blocked={['ACCOUNTANT']}><CustomerProfilePage /></RestrictRoles>} />
        <Route path="portal-admin" element={<RestrictRoles blocked={['ACCOUNTANT']}><PortalAdminPage /></RestrictRoles>} />
        <Route path="coffee-pricing" element={<RestrictRoles blocked={['ACCOUNTANT']}><PortalAdminPage /></RestrictRoles>} />
        <Route path="customer-registrations" element={<RestrictRoles blocked={['ACCOUNTANT']}><CustomerRegistrationsPage /></RestrictRoles>} />
        <Route path="sales-representatives" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><SalesRepresentativesPage /></RestrictRoles>} />
        <Route path="sales-representatives/:id" element={<RestrictRoles blocked={['HEAD_ROASTER', 'ACCOUNTANT']}><SalesRepresentativeDetailPage /></RestrictRoles>} />
        <Route path="sales-commissions" element={<RestrictRoles blocked={['HEAD_ROASTER']}><SalesCommissionsPage /></RestrictRoles>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
