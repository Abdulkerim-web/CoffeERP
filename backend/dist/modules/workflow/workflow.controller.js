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
var WorkflowController_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkflowController = void 0;
const openapi = require("@nestjs/swagger");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const client_1 = require("@prisma/client");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const audit_service_1 = require("../audit/audit.service");
const workflow_dto_1 = require("./dto/workflow.dto");
const workflow_service_1 = require("./workflow.service");
let WorkflowController = WorkflowController_1 = class WorkflowController {
    constructor(workflowService, auditService) {
        this.workflowService = workflowService;
        this.auditService = auditService;
        this.logger = new common_1.Logger(WorkflowController_1.name);
    }
    async getWorkflows() {
        const workflows = this.workflowService.getWorkflowRules();
        return {
            success: true,
            data: {
                workflows,
                total: workflows.length,
            },
            message: 'Workflows retrieved successfully',
        };
    }
    async getAvailableTemplates() {
        return {
            success: true,
            data: {
                templates: [
                    {
                        id: 'order-to-roasting-tpl',
                        name: 'Order to Roasting Automation',
                        description: 'Auto-check green stock and notify Head Roaster when an order is confirmed',
                        trigger: 'order_confirmed',
                        icon: '🔥',
                        steps: [
                            { id: 'step1', name: 'Check Inventory', action: 'check_inventory' },
                            {
                                id: 'step2',
                                name: 'Notify Head Roaster',
                                action: 'send_notification',
                                params: { recipient: 'HEAD_ROASTER' },
                            },
                        ],
                    },
                    {
                        id: 'low-inventory-alert-tpl',
                        name: 'Low Inventory Alert',
                        description: 'Alert Inventory Manager whenever active lot stock drops below 100 kg',
                        trigger: 'inventory_check',
                        icon: '⚠️',
                        steps: [
                            { id: 'step1', name: 'Create Stock Alert', action: 'create_alert', params: { priority: 'HIGH' } },
                            {
                                id: 'step2',
                                name: 'Notify Inventory Manager',
                                action: 'send_notification',
                                params: { recipient: 'INVENTORY_MANAGER' },
                            },
                        ],
                    },
                    {
                        id: 'payment-received-tpl',
                        name: 'Payment Received Automation',
                        description: 'Notify Accountant & log automated reconciliation event when payment arrives',
                        trigger: 'payment_received',
                        icon: '💰',
                        steps: [
                            {
                                id: 'step1',
                                name: 'Notify Accountant',
                                action: 'send_notification',
                                params: { recipient: 'ACCOUNTANT' },
                            },
                        ],
                    },
                    {
                        id: 'quality-pass-tpl',
                        name: 'Quality Pass Automation',
                        description: 'Notify Storekeeper for lot release on high QC cupping scores',
                        trigger: 'quality_inspection_completed',
                        icon: '✅',
                        steps: [
                            {
                                id: 'step1',
                                name: 'Notify Storekeeper',
                                action: 'send_notification',
                                params: { recipient: 'STORE_KEEPER' },
                            },
                        ],
                    },
                ],
            },
            message: 'Templates retrieved successfully',
        };
    }
    async getWorkflowStats() {
        const workflows = this.workflowService.getWorkflowRules();
        const activeCount = workflows.filter((w) => w.isActive).length;
        const inactiveCount = workflows.length - activeCount;
        const triggerCounts = workflows.reduce((acc, w) => {
            acc[w.trigger] = (acc[w.trigger] || 0) + 1;
            return acc;
        }, {});
        return {
            success: true,
            data: {
                totalWorkflows: workflows.length,
                activeWorkflows: activeCount,
                inactiveWorkflows: inactiveCount,
                triggerCounts,
            },
            message: 'Workflow statistics retrieved successfully',
        };
    }
    async getExecutionHistory() {
        const history = await this.workflowService.getWorkflowExecutionHistory(100);
        return {
            success: true,
            data: {
                executions: history,
                total: history.length,
            },
            message: 'Execution history retrieved successfully',
        };
    }
    async getWorkflowsByTrigger(trigger) {
        const workflows = this.workflowService.getWorkflowsByTrigger(trigger);
        return {
            success: true,
            data: {
                trigger,
                workflows,
                total: workflows.length,
            },
            message: 'Workflows retrieved successfully',
        };
    }
    async getWorkflow(id) {
        const workflow = this.workflowService.getWorkflowRule(id);
        if (!workflow) {
            throw new common_1.NotFoundException('Workflow not found');
        }
        return {
            success: true,
            data: workflow,
            message: 'Workflow retrieved successfully',
        };
    }
    async createWorkflow(body, userId) {
        const workflow = await this.workflowService.createWorkflowRule({
            id: body.id,
            name: body.name,
            trigger: body.trigger,
            condition: body.condition,
            steps: body.steps,
            isActive: body.isActive ?? true,
        });
        await this.auditService.log({
            userId,
            action: client_1.AuditAction.CREATE,
            entityType: 'workflow',
            entityId: workflow.id,
            entityNo: workflow.trigger,
            notes: `Created workflow "${workflow.name}"`,
        });
        return {
            success: true,
            data: workflow,
            message: 'Workflow created successfully',
        };
    }
    async triggerWorkflow(trigger, body, userId) {
        const executed = await this.workflowService.executeWorkflow(trigger, {
            ...(body?.payload ?? {}),
            userId,
            manualTest: true,
        });
        return {
            success: true,
            data: { trigger, executed },
            message: executed ? 'Workflow triggered successfully' : 'No active matching workflow executed',
        };
    }
    async updateWorkflow(id, updates, userId) {
        const workflow = await this.workflowService.updateWorkflowRule(id, updates);
        if (!workflow) {
            throw new common_1.NotFoundException('Workflow not found');
        }
        await this.auditService.log({
            userId,
            action: client_1.AuditAction.UPDATE,
            entityType: 'workflow',
            entityId: id,
            notes: `Updated workflow "${workflow.name}"`,
            newValues: updates,
        });
        return {
            success: true,
            data: workflow,
            message: 'Workflow updated successfully',
        };
    }
    async deleteWorkflow(id, userId) {
        const deleted = await this.workflowService.deleteWorkflowRule(id);
        if (!deleted) {
            throw new common_1.NotFoundException('Workflow not found');
        }
        await this.auditService.log({
            userId,
            action: client_1.AuditAction.DELETE,
            entityType: 'workflow',
            entityId: id,
            notes: `Deleted workflow ${id}`,
        });
        return {
            success: true,
            message: 'Workflow deleted successfully',
        };
    }
};
exports.WorkflowController = WorkflowController;
__decorate([
    (0, common_1.Get)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "getWorkflows", null);
__decorate([
    (0, common_1.Get)('templates/available'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "getAvailableTemplates", null);
__decorate([
    (0, common_1.Get)('stats'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "getWorkflowStats", null);
__decorate([
    (0, common_1.Get)('history/logs'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "getExecutionHistory", null);
__decorate([
    (0, common_1.Get)('trigger/:trigger'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('trigger')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "getWorkflowsByTrigger", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "getWorkflow", null);
__decorate([
    (0, common_1.Post)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    openapi.ApiResponse({ status: common_1.HttpStatus.CREATED }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [workflow_dto_1.CreateWorkflowDto, String]),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "createWorkflow", null);
__decorate([
    (0, common_1.Post)('trigger/:trigger/run'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('trigger')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, workflow_dto_1.TriggerWorkflowDto, String]),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "triggerWorkflow", null);
__decorate([
    (0, common_1.Put)(':id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, workflow_dto_1.UpdateWorkflowDto, String]),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "updateWorkflow", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "deleteWorkflow", null);
exports.WorkflowController = WorkflowController = WorkflowController_1 = __decorate([
    (0, swagger_1.ApiTags)('Workflows'),
    (0, swagger_1.ApiBearerAuth)('JWT-auth'),
    (0, common_1.Controller)({ path: 'workflows', version: '1' }),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [workflow_service_1.WorkflowService,
        audit_service_1.AuditService])
], WorkflowController);
//# sourceMappingURL=workflow.controller.js.map