"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var WorkflowService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkflowService = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const WORKFLOW_SETTINGS_KEY = 'WORKFLOW_RULES_CONFIG';
let WorkflowService = WorkflowService_1 = class WorkflowService {
    constructor(prisma, notificationsService) {
        this.prisma = prisma;
        this.notificationsService = notificationsService;
        this.logger = new common_1.Logger(WorkflowService_1.name);
        this.workflows = new Map();
        this.initializeDefaultWorkflows();
    }
    async onModuleInit() {
        await this.loadPersistedWorkflows();
    }
    async loadPersistedWorkflows() {
        try {
            const setting = await this.prisma.systemSetting.findUnique({
                where: { key: WORKFLOW_SETTINGS_KEY },
            });
            if (setting?.value) {
                const parsed = JSON.parse(setting.value);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    this.workflows.clear();
                    for (const rule of parsed) {
                        if (rule?.id && rule?.name) {
                            this.workflows.set(rule.id, rule);
                        }
                    }
                    this.logger.log(`Loaded ${this.workflows.size} persisted workflow rules`);
                }
            }
        }
        catch (error) {
            this.logger.warn('Using default in-memory workflow rules:', error);
        }
    }
    async persistWorkflows() {
        try {
            const serialized = JSON.stringify(Array.from(this.workflows.values()));
            await this.prisma.systemSetting.upsert({
                where: { key: WORKFLOW_SETTINGS_KEY },
                update: { value: serialized, category: 'workflow', type: 'json' },
                create: {
                    key: WORKFLOW_SETTINGS_KEY,
                    value: serialized,
                    type: 'json',
                    category: 'workflow',
                    description: 'Persisted CoffeeERP automation workflow rules',
                },
            });
        }
        catch (error) {
            this.logger.warn('Could not persist workflow rules to system_settings:', error);
        }
    }
    initializeDefaultWorkflows() {
        const now = new Date();
        const defaults = [
            {
                id: 'order-to-roasting',
                name: 'Order to Roasting Automation',
                trigger: 'order_confirmed',
                steps: [
                    {
                        id: 'step1',
                        name: 'Check Inventory',
                        action: 'check_inventory',
                        params: { checkStockLevel: true },
                    },
                    {
                        id: 'step2',
                        name: 'Notify Roaster & Production',
                        action: 'send_notification',
                        params: { recipient: 'HEAD_ROASTER', type: 'PRODUCTION' },
                    },
                ],
                isActive: true,
                createdAt: now,
                updatedAt: now,
            },
            {
                id: 'low-inventory-alert',
                name: 'Low Inventory Alert',
                trigger: 'inventory_check',
                condition: {
                    field: 'availableWeight',
                    operator: 'lt',
                    value: 100,
                },
                steps: [
                    {
                        id: 'step1',
                        name: 'Create Low-Stock Alert',
                        action: 'create_alert',
                        params: { priority: 'HIGH' },
                    },
                    {
                        id: 'step2',
                        name: 'Notify Inventory Manager',
                        action: 'send_notification',
                        params: { recipient: 'INVENTORY_MANAGER' },
                    },
                ],
                isActive: true,
                createdAt: now,
                updatedAt: now,
            },
            {
                id: 'payment-received',
                name: 'Payment Received Automation',
                trigger: 'payment_received',
                steps: [
                    {
                        id: 'step1',
                        name: 'Notify Finance & Accounting',
                        action: 'send_notification',
                        params: { recipient: 'ACCOUNTANT', type: 'PAYMENT' },
                    },
                    {
                        id: 'step2',
                        name: 'Audit Payment Automation',
                        action: 'create_alert',
                        params: { priority: 'MEDIUM' },
                    },
                ],
                isActive: true,
                createdAt: now,
                updatedAt: now,
            },
            {
                id: 'quality-pass-automation',
                name: 'Quality Pass Automation',
                trigger: 'quality_inspection_completed',
                condition: {
                    field: 'passRate',
                    operator: 'gte',
                    value: 95,
                },
                steps: [
                    {
                        id: 'step1',
                        name: 'Notify Storekeeper Ready for Release',
                        action: 'send_notification',
                        params: { recipient: 'STORE_KEEPER', type: 'QUALITY' },
                    },
                ],
                isActive: true,
                createdAt: now,
                updatedAt: now,
            },
        ];
        for (const rule of defaults) {
            this.workflows.set(rule.id, rule);
        }
    }
    async executeWorkflow(triggerId, data) {
        try {
            const matching = Array.from(this.workflows.values()).filter((w) => w.trigger === triggerId && w.isActive);
            if (matching.length === 0) {
                return false;
            }
            let executedAny = false;
            for (const workflow of matching) {
                if (workflow.condition?.field && !this._evaluateCondition(workflow.condition, data)) {
                    continue;
                }
                this.logger.log(`Executing workflow: ${workflow.name}`);
                let completedSteps = 0;
                for (const step of workflow.steps) {
                    const ok = await this._executeStep(workflow, step, data);
                    if (ok)
                        completedSteps++;
                }
                await this._logWorkflowExecution(workflow, { ...data, completedSteps });
                executedAny = true;
            }
            return executedAny;
        }
        catch (error) {
            this.logger.error('Workflow execution error:', error);
            return false;
        }
    }
    async createWorkflowRule(rule) {
        const slug = rule.id?.trim() ||
            `${rule.name
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '')}-${Date.now().toString(36)}`;
        const newRule = {
            ...rule,
            id: slug,
            isActive: rule.isActive ?? true,
            steps: rule.steps ?? [],
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        this.workflows.set(newRule.id, newRule);
        await this.persistWorkflows();
        this.logger.log(`Workflow rule created: ${newRule.name}`);
        return newRule;
    }
    async updateWorkflowRule(id, updates) {
        const workflow = this.workflows.get(id);
        if (!workflow)
            return null;
        const updated = {
            ...workflow,
            ...updates,
            id: workflow.id,
            updatedAt: new Date(),
        };
        this.workflows.set(id, updated);
        await this.persistWorkflows();
        this.logger.log(`Workflow rule updated: ${updated.name}`);
        return updated;
    }
    async deleteWorkflowRule(id) {
        const deleted = this.workflows.delete(id);
        if (deleted) {
            await this.persistWorkflows();
            this.logger.log(`Workflow rule deleted: ${id}`);
        }
        return deleted;
    }
    getWorkflowRules() {
        return Array.from(this.workflows.values());
    }
    getWorkflowRule(id) {
        return this.workflows.get(id);
    }
    getWorkflowsByTrigger(trigger) {
        return Array.from(this.workflows.values()).filter((w) => w.trigger === trigger);
    }
    async runAutomatedChecks() {
        try {
            this.logger.debug('Running automated workflow checks');
            const lowStockLots = await this.prisma.inventoryLot.findMany({
                where: { availableWeightKg: { lt: 100 }, isActive: true },
                take: 10,
            });
            for (const lot of lowStockLots) {
                await this.executeWorkflow('inventory_check', {
                    lotId: lot.id,
                    lotNo: lot.lotNo,
                    availableWeight: lot.availableWeightKg,
                });
            }
            const overdueDeliveries = await this.prisma.deliveryRecord.findMany({
                where: {
                    status: { not: 'DELIVERED' },
                    scheduledDate: { lt: new Date() },
                },
                take: 10,
            });
            for (const delivery of overdueDeliveries) {
                await this.executeWorkflow('delivery_overdue', { deliveryId: delivery.id });
            }
            const pendingApprovals = await this.prisma.approval.findMany({
                where: {
                    status: 'PENDING',
                    createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
                },
                take: 10,
            });
            for (const approval of pendingApprovals) {
                await this.executeWorkflow('approval_pending_24h', { approvalId: approval.id });
            }
        }
        catch (error) {
            this.logger.error('Automated checks error:', error);
        }
    }
    async getWorkflowExecutionHistory(limit = 50) {
        try {
            return await this.prisma.auditLog.findMany({
                where: { entityType: 'workflow' },
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: { users: { select: { name: true } } },
            });
        }
        catch (error) {
            this.logger.error('Get execution history error:', error);
            return [];
        }
    }
    _evaluateCondition(condition, data) {
        if (!condition.field || !condition.operator)
            return true;
        const dataValue = data[condition.field];
        const targetValue = condition.value;
        switch (condition.operator) {
            case 'eq':
                return dataValue === targetValue;
            case 'gt':
                return Number(dataValue) > Number(targetValue);
            case 'lt':
                return Number(dataValue) < Number(targetValue);
            case 'gte':
                return Number(dataValue) >= Number(targetValue);
            case 'lte':
                return Number(dataValue) <= Number(targetValue);
            case 'contains':
                return String(dataValue ?? '').includes(String(targetValue ?? ''));
            default:
                return true;
        }
    }
    async _executeStep(workflow, step, data) {
        try {
            this.logger.log(`Executing step: ${step.name} (${step.action})`);
            if (step.action === 'send_notification' || step.action === 'create_alert') {
                const recipientRaw = String(step.params?.recipient || 'GENERAL_MANAGER').toUpperCase();
                const roleMap = {
                    HEAD_ROASTER: client_1.UserRole.HEAD_ROASTER,
                    INVENTORY_MANAGER: client_1.UserRole.INVENTORY_MANAGER,
                    ACCOUNTANT: client_1.UserRole.ACCOUNTANT,
                    STORE_KEEPER: client_1.UserRole.STORE_KEEPER,
                    OPERATIONS_MANAGER: client_1.UserRole.OPERATIONS_MANAGER,
                    GENERAL_MANAGER: client_1.UserRole.GENERAL_MANAGER,
                    HR_MANAGER: client_1.UserRole.HR_MANAGER,
                };
                const targetRole = roleMap[recipientRaw] ?? client_1.UserRole.GENERAL_MANAGER;
                const notifType = workflow.trigger.includes('inventory') || step.action === 'create_alert'
                    ? client_1.NotificationType.STOCK_ALERT
                    : workflow.trigger.includes('order')
                        ? client_1.NotificationType.ORDER
                        : workflow.trigger.includes('payment')
                            ? client_1.NotificationType.PAYMENT
                            : workflow.trigger.includes('quality')
                                ? client_1.NotificationType.QC_UPDATE
                                : client_1.NotificationType.GENERAL;
                await this.notificationsService?.notifyRolesIdempotent({
                    roles: [targetRole],
                    type: notifType,
                    title: `Workflow Triggered: ${workflow.name}`,
                    message: `Step "${step.name}" executed for trigger "${workflow.trigger}".`,
                    entityType: 'workflow',
                    entityId: workflow.id,
                    priority: step.params?.priority === 'HIGH' ? 'HIGH' : 'MEDIUM',
                    category: 'AUTOMATION',
                    dedupeKey: `wf:${workflow.id}:${step.id}:${new Date().toISOString().slice(0, 10)}:${String(data?.lotId || data?.orderId || 'manual')}`,
                });
                return true;
            }
            if (step.action === 'check_inventory') {
                const lowCount = await this.prisma.inventoryLot.count({
                    where: { availableWeightKg: { lt: 100 }, isActive: true },
                });
                this.logger.debug(`Workflow inventory check found ${lowCount} low-stock lots`);
                return true;
            }
            return true;
        }
        catch (error) {
            this.logger.error(`Step execution error: ${step.name}`, error);
            return false;
        }
    }
    async _logWorkflowExecution(workflow, data) {
        try {
            await this.prisma.auditLog.create({
                data: {
                    userId: typeof data?.userId === 'string' ? data.userId : null,
                    action: client_1.AuditAction.EXPORT,
                    entityType: 'workflow',
                    entityId: workflow.id,
                    entityNo: workflow.trigger,
                    notes: `Executed "${workflow.name}" (${workflow.trigger})`,
                    newValues: data,
                },
            });
        }
        catch (error) {
            this.logger.warn('Failed to log workflow execution:', error);
        }
    }
};
exports.WorkflowService = WorkflowService;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_5_MINUTES),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], WorkflowService.prototype, "runAutomatedChecks", null);
exports.WorkflowService = WorkflowService = WorkflowService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], WorkflowService);
//# sourceMappingURL=workflow.service.js.map