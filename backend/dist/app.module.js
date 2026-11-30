"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const block_customer_guard_1 = require("./common/guards/block-customer.guard");
const config_1 = require("@nestjs/config");
const throttler_1 = require("@nestjs/throttler");
const schedule_1 = require("@nestjs/schedule");
const prisma_module_1 = require("./prisma/prisma.module");
const auth_module_1 = require("./modules/auth/auth.module");
const users_module_1 = require("./modules/users/users.module");
const suppliers_module_1 = require("./modules/suppliers/suppliers.module");
const procurement_module_1 = require("./modules/procurement/procurement.module");
const receiving_module_1 = require("./modules/receiving/receiving.module");
const quality_module_1 = require("./modules/quality/quality.module");
const machines_module_1 = require("./modules/machines/machines.module");
const inventory_module_1 = require("./modules/inventory/inventory.module");
const roasting_module_1 = require("./modules/roasting/roasting.module");
const grinding_module_1 = require("./modules/grinding/grinding.module");
const packaging_module_1 = require("./modules/packaging/packaging.module");
const customers_module_1 = require("./modules/customers/customers.module");
const orders_module_1 = require("./modules/orders/orders.module");
const delivery_module_1 = require("./modules/delivery/delivery.module");
const payments_module_1 = require("./modules/payments/payments.module");
const banking_module_1 = require("./modules/banking/banking.module");
const expenses_module_1 = require("./modules/expenses/expenses.module");
const payroll_module_1 = require("./modules/payroll/payroll.module");
const hr_module_1 = require("./modules/hr/hr.module");
const approvals_module_1 = require("./modules/approvals/approvals.module");
const notifications_module_1 = require("./modules/notifications/notifications.module");
const reports_module_1 = require("./modules/reports/reports.module");
const audit_module_1 = require("./modules/audit/audit.module");
const ai_module_1 = require("./modules/ai/ai.module");
const yield_loss_module_1 = require("./modules/yield-loss/yield-loss.module");
const farms_module_1 = require("./modules/farms/farms.module");
const email_module_1 = require("./modules/email/email.module");
const telegram_module_1 = require("./modules/telegram/telegram.module");
const alerts_module_1 = require("./modules/alerts/alerts.module");
const company_module_1 = require("./modules/company/company.module");
const monitoring_module_1 = require("./modules/monitoring/monitoring.module");
const performance_module_1 = require("./modules/performance/performance.module");
const mfa_module_1 = require("./modules/mfa/mfa.module");
const encryption_module_1 = require("./modules/encryption/encryption.module");
const reporting_module_1 = require("./modules/reporting/reporting.module");
const workflow_module_1 = require("./modules/workflow/workflow.module");
const supplier_portal_module_1 = require("./modules/supplier-portal/supplier-portal.module");
const purchasing_requests_module_1 = require("./modules/purchasing-requests/purchasing-requests.module");
const portal_module_1 = require("./modules/portal/portal.module");
const registration_module_1 = require("./modules/registration/registration.module");
const sales_representatives_module_1 = require("./modules/sales-representatives/sales-representatives.module");
const sales_commissions_module_1 = require("./modules/sales-commissions/sales-commissions.module");
const sales_rep_portal_module_1 = require("./modules/sales-rep-portal/sales-rep-portal.module");
const general_materials_module_1 = require("./modules/general-materials/general-materials.module");
const fulfillment_module_1 = require("./modules/fulfillment/fulfillment.module");
const green_handover_module_1 = require("./modules/green-handover/green-handover.module");
const roasted_handover_module_1 = require("./modules/roasted-handover/roasted-handover.module");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule.forRoot({
                isGlobal: true,
                envFilePath: '.env',
            }),
            throttler_1.ThrottlerModule.forRoot([{
                    ttl: 60000,
                    limit: 100,
                }]),
            schedule_1.ScheduleModule.forRoot(),
            prisma_module_1.PrismaModule,
            auth_module_1.AuthModule,
            users_module_1.UsersModule,
            suppliers_module_1.SuppliersModule,
            procurement_module_1.ProcurementModule,
            receiving_module_1.ReceivingModule,
            quality_module_1.QualityModule,
            machines_module_1.MachinesModule,
            inventory_module_1.InventoryModule,
            roasting_module_1.RoastingModule,
            grinding_module_1.GrindingModule,
            packaging_module_1.PackagingModule,
            customers_module_1.CustomersModule,
            orders_module_1.OrdersModule,
            delivery_module_1.DeliveryModule,
            payments_module_1.PaymentsModule,
            banking_module_1.BankingModule,
            expenses_module_1.ExpensesModule,
            payroll_module_1.PayrollModule,
            hr_module_1.HrModule,
            approvals_module_1.ApprovalsModule,
            notifications_module_1.NotificationsModule,
            reports_module_1.ReportsModule,
            audit_module_1.AuditModule,
            ai_module_1.AiModule,
            yield_loss_module_1.YieldLossModule,
            farms_module_1.FarmsModule,
            email_module_1.EmailModule,
            telegram_module_1.TelegramModule,
            alerts_module_1.AlertsModule,
            company_module_1.CompanyModule,
            monitoring_module_1.MonitoringModule,
            performance_module_1.PerformanceModule,
            mfa_module_1.MfaModule,
            encryption_module_1.EncryptionModule,
            reporting_module_1.ReportingModule,
            workflow_module_1.WorkflowModule,
            supplier_portal_module_1.SupplierPortalModule,
            purchasing_requests_module_1.PurchasingRequestsModule,
            portal_module_1.PortalModule,
            registration_module_1.RegistrationModule,
            sales_representatives_module_1.SalesRepresentativesModule,
            sales_commissions_module_1.SalesCommissionsModule,
            sales_rep_portal_module_1.SalesRepPortalModule,
            general_materials_module_1.GeneralMaterialsModule,
            fulfillment_module_1.FulfillmentModule,
            green_handover_module_1.GreenHandoverModule,
            roasted_handover_module_1.RoastedHandoverModule,
        ],
        providers: [
            {
                provide: core_1.APP_GUARD,
                useClass: block_customer_guard_1.BlockCustomerGuard,
            },
        ],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map