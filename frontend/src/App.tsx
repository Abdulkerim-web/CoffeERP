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
import DeliveryPage from './pages/DeliveryPage'
import BankingPage from './pages/BankingPage'
import PayrollPage from './pages/PayrollPage'
import HrPage from './pages/HrPage'
import AuditPage from './pages/AuditPage'
import NotificationsPage from './pages/NotificationsPage'
import PaymentsPage from './pages/PaymentsPage'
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

function RequireAuth({ children }: { children: React.ReactNode }) {
  const token = useAuthStore(s => s.token)
  if (!token) return <Navigate to="/login" replace />
  return <>{children}</>
}

export default function App() {
  const loadMe = useAuthStore(s => s.loadMe)
  useEffect(() => { loadMe() }, [])

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="suppliers" element={<SuppliersPage />} />
        <Route path="suppliers/:id" element={<SupplierDetailPage />} />
        <Route path="inventory" element={<InventoryPage />} />
        <Route path="receiving" element={<ReceivingPage />} />
        <Route path="procurement" element={<ProcurementPage />} />
        <Route path="quality" element={<QualityPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="expenses" element={<ExpensesPage />} />
        <Route path="approvals" element={<ApprovalsPage />} />
        <Route path="ai-assistant" element={<AiAssistantPage />} />
        <Route path="machines" element={<MachinesPage />} />
        <Route path="roasting" element={<RoastingPage />} />
        <Route path="grinding" element={<GrindingPage />} />
        {/* <Route path="processing" element={<ProcessingPage />} /> */}  {/* DEPRECATED: Phase 2C */}
        <Route path="packaging" element={<PackagingPage />} />
        <Route path="delivery" element={<DeliveryPage />} />
        <Route path="banking" element={<BankingPage />} />
        <Route path="payroll" element={<PayrollPage />} />
        <Route path="hr" element={<HrPage />} />
        <Route path="audit" element={<AuditPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="yield-loss" element={<YieldLossPage />} />
        <Route path="bi-dashboard" element={<BiDashboardPage />} />
        <Route path="farm-map" element={<FarmMapPage />} />
        <Route path="roles" element={<RolesPage />} />
        <Route path="alert-rules" element={<AlertRulesPage />} />
        <Route path="scheduled-reports" element={<ScheduledReportsPage />} />
        <Route path="currencies" element={<CurrenciesPage />} />
        <Route path="monitoring" element={<MonitoringPage />} />
        <Route path="performance" element={<PerformancePage />} />
        <Route path="mfa-setup" element={<MfaSetupPage />} />
        <Route path="encryption" element={<EncryptionPage />} />
        <Route path="advanced-reporting" element={<AdvancedReportingPage />} />
        <Route path="workflow-automation" element={<WorkflowAutomationPage />} />
        <Route path="supplier-portal" element={<SupplierPortalPage />} />
        <Route path="qc-dashboard" element={<QCDashboardPage />} />
        <Route path="qc-inspections" element={<QCInspectionsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
