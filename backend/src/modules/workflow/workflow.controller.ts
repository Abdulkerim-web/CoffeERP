import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { WorkflowService, WorkflowRule, WorkflowStep } from './workflow.service';
import { AuditService } from '../audit/audit.service';

@Controller('api/v1/workflows')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WorkflowController {
  private readonly logger = new Logger(WorkflowController.name);

  constructor(
    private readonly workflowService: WorkflowService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Get all workflow rules
   * GET /api/v1/workflows
   */
  @Get()
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  async getWorkflows(@CurrentUser() user?: any) {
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
    } catch (error) {
      this.logger.error('Get workflows error:', error);
      return {
        success: false,
        error: 'WORKFLOWS_FETCH_ERROR',
        message: 'Failed to retrieve workflows',
      };
    }
  }

  /**
   * Get workflow by ID
   * GET /api/v1/workflows/:id
   */
  @Get(':id')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  async getWorkflow(@Param('id') id: string, @CurrentUser() user?: any) {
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
    } catch (error) {
      this.logger.error('Get workflow error:', error);
      return {
        success: false,
        error: 'WORKFLOW_FETCH_ERROR',
        message: 'Failed to retrieve workflow',
      };
    }
  }

  /**
   * Create workflow rule
   * POST /api/v1/workflows
   */
  @Post()
  @Roles(UserRole.GENERAL_MANAGER)
  @HttpCode(HttpStatus.CREATED)
  async createWorkflow(
    @Body()
    body: {
      id: string;
      name: string;
      trigger: string;
      condition?: any;
      steps: WorkflowStep[];
    },
    @CurrentUser() user?: any,
  ) {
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
    } catch (error) {
      this.logger.error('Create workflow error:', error);
      return {
        success: false,
        error: 'WORKFLOW_CREATE_ERROR',
        message: 'Failed to create workflow',
      };
    }
  }

  /**
   * Update workflow rule
   * PUT /api/v1/workflows/:id
   */
  @Put(':id')
  @Roles(UserRole.GENERAL_MANAGER)
  @HttpCode(HttpStatus.OK)
  async updateWorkflow(
    @Param('id') id: string,
    @Body() updates: Partial<WorkflowRule>,
    @CurrentUser() user?: any,
  ) {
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
    } catch (error) {
      this.logger.error('Update workflow error:', error);
      return {
        success: false,
        error: 'WORKFLOW_UPDATE_ERROR',
        message: 'Failed to update workflow',
      };
    }
  }

  /**
   * Delete workflow rule
   * DELETE /api/v1/workflows/:id
   */
  @Delete(':id')
  @Roles(UserRole.GENERAL_MANAGER)
  @HttpCode(HttpStatus.OK)
  async deleteWorkflow(@Param('id') id: string, @CurrentUser() user?: any) {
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
    } catch (error) {
      this.logger.error('Delete workflow error:', error);
      return {
        success: false,
        error: 'WORKFLOW_DELETE_ERROR',
        message: 'Failed to delete workflow',
      };
    }
  }

  /**
   * Get workflows by trigger
   * GET /api/v1/workflows/trigger/:trigger
   */
  @Get('trigger/:trigger')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  async getWorkflowsByTrigger(@Param('trigger') trigger: string) {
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
    } catch (error) {
      this.logger.error('Get workflows by trigger error:', error);
      return {
        success: false,
        error: 'WORKFLOWS_FETCH_ERROR',
        message: 'Failed to retrieve workflows',
      };
    }
  }

  /**
   * Get workflow execution history
   * GET /api/v1/workflows/history/logs
   */
  @Get('history/logs')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  async getExecutionHistory(@CurrentUser() user?: any) {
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
    } catch (error) {
      this.logger.error('Get execution history error:', error);
      return {
        success: false,
        error: 'HISTORY_FETCH_ERROR',
        message: 'Failed to retrieve execution history',
      };
    }
  }

  /**
   * Get available workflow templates
   * GET /api/v1/workflows/templates/available
   */
  @Get('templates/available')
  @Roles(UserRole.GENERAL_MANAGER)
  @HttpCode(HttpStatus.OK)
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

  /**
   * Get workflow statistics
   * GET /api/v1/workflows/stats
   */
  @Get('stats')
  @Roles(UserRole.GENERAL_MANAGER)
  @HttpCode(HttpStatus.OK)
  async getWorkflowStats() {
    try {
      const workflows = this.workflowService.getWorkflowRules();
      const activeCount = workflows.filter((w) => w.isActive).length;
      const inactiveCount = workflows.length - activeCount;

      const triggerCounts = workflows.reduce((acc, w) => {
        acc[w.trigger] = (acc[w.trigger] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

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
    } catch (error) {
      this.logger.error('Get workflow stats error:', error);
      return {
        success: false,
        error: 'STATS_FETCH_ERROR',
        message: 'Failed to retrieve workflow statistics',
      };
    }
  }
}
