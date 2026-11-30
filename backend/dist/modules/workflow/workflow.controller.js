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
const client_1 = require("@prisma/client");
const jwt_auth_guard_1 = require("../../common/guards/jwt-auth.guard");
const roles_guard_1 = require("../../common/guards/roles.guard");
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const workflow_service_1 = require("./workflow.service");
const audit_service_1 = require("../audit/audit.service");
let WorkflowController = WorkflowController_1 = class WorkflowController {
    constructor(workflowService, auditService) {
        this.workflowService = workflowService;
        this.auditService = auditService;
        this.logger = new common_1.Logger(WorkflowController_1.name);
    }
    async getWorkflows(user) {
        try {
            const workflows = this.workflowService.getWorkflowRules();
            await this.auditService.log({
                userId: user?.id,
                action: 'VIEW',
                entityType: 'workflows',
            });
            return {
                success: true,
                data: {
                    workflows,
                    total: workflows.length,
                },
                message: 'Workflows retrieved successfully',
            };
        }
        catch (error) {
            this.logger.error('Get workflows error:', error);
            return {
                success: false,
                error: 'WORKFLOWS_FETCH_ERROR',
                message: 'Failed to retrieve workflows',
            };
        }
    }
    async getWorkflow(id, user) {
        try {
            const workflow = this.workflowService.getWorkflowRule(id);
            if (!workflow) {
                return {
                    success: false,
                    error: 'WORKFLOW_NOT_FOUND',
                    message: 'Workflow not found',
                };
            }
            await this.auditService.log({
                userId: user?.id,
                action: 'VIEW',
                entityType: 'workflow',
                entityId: id,
            });
            return {
                success: true,
                data: workflow,
                message: 'Workflow retrieved successfully',
            };
        }
        catch (error) {
            this.logger.error('Get workflow error:', error);
            return {
                success: false,
                error: 'WORKFLOW_FETCH_ERROR',
                message: 'Failed to retrieve workflow',
            };
        }
    }
    async createWorkflow(body, user) {
        try {
            const workflow = await this.workflowService.createWorkflowRule({
                ...body,
                isActive: true,
            });
            await this.auditService.log({
                userId: user?.id,
                action: 'CREATE',
                entityType: 'workflow',
                entityId: workflow.id,
                details: JSON.stringify({ name: workflow.name, trigger: workflow.trigger }),
            });
            return {
                success: true,
                data: workflow,
                message: 'Workflow created successfully',
            };
        }
        catch (error) {
            this.logger.error('Create workflow error:', error);
            return {
                success: false,
                error: 'WORKFLOW_CREATE_ERROR',
                message: 'Failed to create workflow',
            };
        }
    }
    async updateWorkflow(id, updates, user) {
        try {
            const workflow = await this.workflowService.updateWorkflowRule(id, updates);
            if (!workflow) {
                return {
                    success: false,
                    error: 'WORKFLOW_NOT_FOUND',
                    message: 'Workflow not found',
                };
            }
            await this.auditService.log({
                userId: user?.id,
                action: 'UPDATE',
                entityType: 'workflow',
                entityId: id,
                details: JSON.stringify(updates),
            });
            return {
                success: true,
                data: workflow,
                message: 'Workflow updated successfully',
            };
        }
        catch (error) {
            this.logger.error('Update workflow error:', error);
            return {
                success: false,
                error: 'WORKFLOW_UPDATE_ERROR',
                message: 'Failed to update workflow',
            };
        }
    }
    async deleteWorkflow(id, user) {
        try {
            const deleted = await this.workflowService.deleteWorkflowRule(id);
            if (!deleted) {
                return {
                    success: false,
                    error: 'WORKFLOW_NOT_FOUND',
                    message: 'Workflow not found',
                };
            }
            await this.auditService.log({
                userId: user?.id,
                action: 'DELETE',
                entityType: 'workflow',
                entityId: id,
            });
            return {
                success: true,
                message: 'Workflow deleted successfully',
            };
        }
        catch (error) {
            this.logger.error('Delete workflow error:', error);
            return {
                success: false,
                error: 'WORKFLOW_DELETE_ERROR',
                message: 'Failed to delete workflow',
            };
        }
    }
    async getWorkflowsByTrigger(trigger) {
        try {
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
        catch (error) {
            this.logger.error('Get workflows by trigger error:', error);
            return {
                success: false,
                error: 'WORKFLOWS_FETCH_ERROR',
                message: 'Failed to retrieve workflows',
            };
        }
    }
    async getExecutionHistory(user) {
        try {
            const history = await this.workflowService.getWorkflowExecutionHistory(100);
            await this.auditService.log({
                userId: user?.id,
                action: 'VIEW',
                entityType: 'workflow_history',
            });
            return {
                success: true,
                data: {
                    executions: history,
                    total: history.length,
                },
                message: 'Execution history retrieved successfully',
            };
        }
        catch (error) {
            this.logger.error('Get execution history error:', error);
            return {
                success: false,
                error: 'HISTORY_FETCH_ERROR',
                message: 'Failed to retrieve execution history',
            };
        }
    }
    async getAvailableTemplates() {
        return {
            success: true,
            data: {
                templates: [
                    {
                        id: 'order-to-roasting',
                        name: 'Order to Roasting Automation',
                        description: 'Auto-create roasting job when order is confirmed',
                        trigger: 'order_confirmed',
                        icon: '🔥',
                    },
                    {
                        id: 'low-inventory-alert',
                        name: 'Low Inventory Alert',
                        description: 'Alert manager when stock falls below threshold',
                        trigger: 'inventory_check',
                        icon: '⚠️',
                    },
                    {
                        id: 'payment-received',
                        name: 'Payment Received Automation',
                        description: 'Auto-update receivables and send receipts',
                        trigger: 'payment_received',
                        icon: '💰',
                    },
                    {
                        id: 'quality-pass-automation',
                        name: 'Quality Pass Automation',
                        description: 'Auto-approve quality for high scores',
                        trigger: 'quality_inspection_completed',
                        icon: '✓',
                    },
                    {
                        id: 'delivery-confirmation',
                        name: 'Delivery Confirmation',
                        description: 'Auto-create delivery records and send notifications',
                        trigger: 'order_packed',
                        icon: '🚛',
                    },
                    {
                        id: 'invoice-generation',
                        name: 'Invoice Generation',
                        description: 'Auto-generate and email invoices on order delivery',
                        trigger: 'order_delivered',
                        icon: '📄',
                    },
                ],
            },
            message: 'Templates retrieved successfully',
        };
    }
    async getWorkflowStats() {
        try {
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
        catch (error) {
            this.logger.error('Get workflow stats error:', error);
            return {
                success: false,
                error: 'STATS_FETCH_ERROR',
                message: 'Failed to retrieve workflow statistics',
            };
        }
    }
};
exports.WorkflowController = WorkflowController;
__decorate([
    (0, common_1.Get)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "getWorkflows", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "getWorkflow", null);
__decorate([
    (0, common_1.Post)(),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    openapi.ApiResponse({ status: common_1.HttpStatus.CREATED, type: Object }),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "createWorkflow", null);
__decorate([
    (0, common_1.Put)(':id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "updateWorkflow", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "deleteWorkflow", null);
__decorate([
    (0, common_1.Get)('trigger/:trigger'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, common_1.Param)('trigger')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "getWorkflowsByTrigger", null);
__decorate([
    (0, common_1.Get)('history/logs'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER, client_1.UserRole.OPERATIONS_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "getExecutionHistory", null);
__decorate([
    (0, common_1.Get)('templates/available'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "getAvailableTemplates", null);
__decorate([
    (0, common_1.Get)('stats'),
    (0, roles_decorator_1.Roles)(client_1.UserRole.GENERAL_MANAGER),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    openapi.ApiResponse({ status: common_1.HttpStatus.OK, type: Object }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], WorkflowController.prototype, "getWorkflowStats", null);
exports.WorkflowController = WorkflowController = WorkflowController_1 = __decorate([
    (0, common_1.Controller)('api/v1/workflows'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [workflow_service_1.WorkflowService,
        audit_service_1.AuditService])
], WorkflowController);
//# sourceMappingURL=workflow.controller.js.map