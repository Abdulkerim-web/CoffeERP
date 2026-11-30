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
var WorkflowService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkflowService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const schedule_1 = require("@nestjs/schedule");
let WorkflowService = WorkflowService_1 = class WorkflowService {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(WorkflowService_1.name);
        this.workflows = new Map();
        this.initializeDefaultWorkflows();
    }
    initializeDefaultWorkflows() {
        this.workflows.set('order-to-roasting', {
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
                    name: 'Create Roasting Job',
                    action: 'create_roasting_job',
                    params: { autoSchedule: true },
                },
                {
                    id: 'step3',
                    name: 'Notify Roaster',
                    action: 'send_notification',
                    params: { recipient: 'head_roaster', type: 'NEW_JOB' },
                },
            ],
            isActive: true,
            createdAt: new Date(),
            updatedAt: new Date(),
        });
        this.workflows.set('low-inventory-alert', {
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
                    name: 'Create Alert',
                    action: 'create_alert',
                    params: { priority: 'high' },
                },
                {
                    id: 'step2',
                    name: 'Notify Inventory Manager',
                    action: 'send_notification',
                    params: { recipient: 'inventory_manager' },
                },
                {
                    id: 'step3',
                    name: 'Suggest Reorder',
                    action: 'suggest_purchase_request',
                    params: { autoGenerate: false },
                },
            ],
            isActive: true,
            createdAt: new Date(),
            updatedAt: new Date(),
        });
        this.workflows.set('payment-received', {
            id: 'payment-received',
            name: 'Payment Received Automation',
            trigger: 'payment_received',
            steps: [
                {
                    id: 'step1',
                    name: 'Update Receivable Status',
                    action: 'update_receivable',
                    params: { status: 'PAID' },
                },
                {
                    id: 'step2',
                    name: 'Send Receipt',
                    action: 'send_email',
                    params: { template: 'payment_receipt' },
                },
                {
                    id: 'step3',
                    name: 'Create Journal Entry',
                    action: 'create_journal_entry',
                    params: { type: 'PAYMENT_IN' },
                },
            ],
            isActive: true,
            createdAt: new Date(),
            updatedAt: new Date(),
        });
        this.workflows.set('quality-pass-automation', {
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
                    name: 'Auto-approve Quality',
                    action: 'approve_quality',
                },
                {
                    id: 'step2',
                    name: 'Release to Next Stage',
                    action: 'release_to_stage',
                    params: { stage: 'processing' },
                },
            ],
            isActive: true,
            createdAt: new Date(),
            updatedAt: new Date(),
        });
        this.logger.log('Workflow automations initialized');
    }
    async executeWorkflow(triggerId, data) {
        try {
            const workflow = Array.from(this.workflows.values()).find((w) => w.trigger === triggerId);
            if (!workflow || !workflow.isActive) {
                return false;
            }
            this.logger.log(`Executing workflow: ${workflow.name}`);
            if (workflow.condition && !this._evaluateCondition(workflow.condition, data)) {
                this.logger.log(`Workflow condition not met: ${workflow.name}`);
                return false;
            }
            for (const step of workflow.steps) {
                const result = await this._executeStep(step, data);
                if (!result) {
                    this.logger.warn(`Workflow step failed: ${step.name}`);
                }
            }
            await this._logWorkflowExecution(workflow.id, data);
            return true;
        }
        catch (error) {
            this.logger.error('Workflow execution error:', error);
            return false;
        }
    }
    async createWorkflowRule(rule) {
        try {
            const newRule = {
                ...rule,
                createdAt: new Date(),
                updatedAt: new Date(),
            };
            this.workflows.set(newRule.id, newRule);
            this.logger.log(`Workflow rule created: ${newRule.name}`);
            return newRule;
        }
        catch (error) {
            this.logger.error('Create workflow rule error:', error);
            throw error;
        }
    }
    async updateWorkflowRule(id, updates) {
        try {
            const workflow = this.workflows.get(id);
            if (!workflow) {
                return null;
            }
            const updated = {
                ...workflow,
                ...updates,
                updatedAt: new Date(),
            };
            this.workflows.set(id, updated);
            this.logger.log(`Workflow rule updated: ${updated.name}`);
            return updated;
        }
        catch (error) {
            this.logger.error('Update workflow rule error:', error);
            throw error;
        }
    }
    async deleteWorkflowRule(id) {
        try {
            const deleted = this.workflows.delete(id);
            if (deleted) {
                this.logger.log(`Workflow rule deleted: ${id}`);
            }
            return deleted;
        }
        catch (error) {
            this.logger.error('Delete workflow rule error:', error);
            throw error;
        }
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
            });
            for (const lot of lowStockLots) {
                await this.executeWorkflow('inventory_check', {
                    lotId: lot.id,
                    availableWeight: lot.availableWeightKg,
                });
            }
            const overdueDeliveries = await this.prisma.deliveryRecord.findMany({
                where: {
                    status: { not: 'DELIVERED' },
                    scheduledDate: { lt: new Date() },
                },
            });
            for (const delivery of overdueDeliveries) {
                await this.executeWorkflow('delivery_overdue', { deliveryId: delivery.id });
            }
            const pendingApprovals = await this.prisma.approval.findMany({
                where: { status: 'PENDING', createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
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
            return ((await this.prisma.auditLog.findMany({
                where: { entityType: 'workflow' },
                take: limit,
                orderBy: { createdAt: 'desc' },
            })) || []);
        }
        catch (error) {
            this.logger.error('Get execution history error:', error);
            return [];
        }
    }
    _evaluateCondition(condition, data) {
        const { field, operator, value } = condition;
        const dataValue = data[field];
        switch (operator) {
            case 'eq':
                return dataValue === value;
            case 'gt':
                return dataValue > value;
            case 'lt':
                return dataValue < value;
            case 'gte':
                return dataValue >= value;
            case 'lte':
                return dataValue <= value;
            case 'contains':
                return String(dataValue).includes(String(value));
            default:
                return true;
        }
    }
    async _executeStep(step, data) {
        try {
            this.logger.log(`Executing step: ${step.name} (${step.action})`);
            switch (step.action) {
                case 'check_inventory':
                    return true;
                case 'create_roasting_job':
                    return true;
                case 'send_notification':
                    return true;
                case 'create_alert':
                    return true;
                case 'suggest_purchase_request':
                    return true;
                case 'update_receivable':
                    return true;
                case 'send_email':
                    return true;
                case 'create_journal_entry':
                    return true;
                case 'approve_quality':
                    return true;
                case 'release_to_stage':
                    return true;
                default:
                    return false;
            }
        }
        catch (error) {
            this.logger.error(`Step execution error: ${step.name}`, error);
            return false;
        }
    }
    async _logWorkflowExecution(workflowId, data) {
        try {
            await this.prisma.auditLog.create({
                data: {
                    userId: data?.userId ?? null,
                    action: 'EXPORT',
                    entityType: 'workflow',
                    entityId: workflowId,
                    notes: JSON.stringify(data),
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
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], WorkflowService);
//# sourceMappingURL=workflow.service.js.map