import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { SuppliersModule } from './modules/suppliers/suppliers.module';
import { ProcurementModule } from './modules/procurement/procurement.module';
import { ReceivingModule } from './modules/receiving/receiving.module';
import { QualityModule } from './modules/quality/quality.module';
// import { ProcessingModule } from './modules/processing/processing.module';  // DEPRECATED: Phase 2C - See PHASE_2C_INVESTIGATION.md
import { MachinesModule } from './modules/machines/machines.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { RoastingModule } from './modules/roasting/roasting.module';
import { GrindingModule } from './modules/grinding/grinding.module';
import { PackagingModule } from './modules/packaging/packaging.module';
import { CustomersModule } from './modules/customers/customers.module';
import { OrdersModule } from './modules/orders/orders.module';
import { DeliveryModule } from './modules/delivery/delivery.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { BankingModule } from './modules/banking/banking.module';
import { ExpensesModule } from './modules/expenses/expenses.module';
import { PayrollModule } from './modules/payroll/payroll.module';
import { HrModule } from './modules/hr/hr.module';
import { ApprovalsModule } from './modules/approvals/approvals.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { ReportsModule } from './modules/reports/reports.module';
import { AuditModule } from './modules/audit/audit.module';
import { AiModule } from './modules/ai/ai.module';
import { YieldLossModule } from './modules/yield-loss/yield-loss.module';
import { FarmsModule } from './modules/farms/farms.module';
import { EmailModule } from './modules/email/email.module';
import { TelegramModule } from './modules/telegram/telegram.module';
import { AlertsModule } from './modules/alerts/alerts.module';
import { CompanyModule } from './modules/company/company.module';
import { MonitoringModule } from './modules/monitoring/monitoring.module';
import { PerformanceModule } from './modules/performance/performance.module';
import { MfaModule } from './modules/mfa/mfa.module';
import { EncryptionModule } from './modules/encryption/encryption.module';
import { ReportingModule } from './modules/reporting/reporting.module';
import { WorkflowModule } from './modules/workflow/workflow.module';
import { SupplierPortalModule } from './modules/supplier-portal/supplier-portal.module';
import { PurchasingRequestsModule } from './modules/purchasing-requests/purchasing-requests.module';

@Module({
  imports: [
    // ── Config ──────────────────────────────────────────────
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    // ── Rate Limiting ────────────────────────────────────────
    ThrottlerModule.forRoot([{
      ttl: 60000,
      limit: 100,
    }]),

    // ── Scheduling ───────────────────────────────────────────
    ScheduleModule.forRoot(),

    // ── Database ─────────────────────────────────────────────
    PrismaModule,

    // ── Feature Modules ──────────────────────────────────────
    AuthModule,
    UsersModule,
    SuppliersModule,
    ProcurementModule,
    ReceivingModule,
    QualityModule,
    // ProcessingModule,  // DEPRECATED: Phase 2C - Module disabled, routes not exposed
    MachinesModule,
    InventoryModule,
    RoastingModule,
    GrindingModule,
    PackagingModule,
    CustomersModule,
    OrdersModule,
    DeliveryModule,
    PaymentsModule,
    BankingModule,
    ExpensesModule,
    PayrollModule,
    HrModule,
    ApprovalsModule,
    NotificationsModule,
    ReportsModule,
    AuditModule,
    AiModule,
    YieldLossModule,
    FarmsModule,
    EmailModule,
    TelegramModule,
    AlertsModule,
    CompanyModule,
    MonitoringModule,
    PerformanceModule,
    MfaModule,
    EncryptionModule,
    ReportingModule,
    WorkflowModule,
    SupplierPortalModule,
    PurchasingRequestsModule,
  ],
})
export class AppModule {}
