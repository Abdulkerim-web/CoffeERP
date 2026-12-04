import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  NotFoundException,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuditAction, UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuditService } from '../audit/audit.service';
import {
  CreateWorkflowDto,
  TriggerWorkflowDto,
  UpdateWorkflowDto,
} from './dto/workflow.dto';
import { WorkflowRule, WorkflowService } from './workflow.service';

@ApiTags('Workflows')
@ApiBearerAuth('JWT-auth')
@Controller({ path: 'workflows', version: '1' })
@UseGuards(JwtAuthGuard, RolesGuard)
export class WorkflowController {
  private readonly logger = new Logger(WorkflowController.name);

  constructor(
    private readonly workflowService: WorkflowService,
    private readonly auditService: AuditService,
  ) {}

  @Get()
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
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

  // Static sub-routes MUST appear before @Get(':id') so Express/NestJS never swallows them.

  @Get('templates/available')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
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

  @Get('stats')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  async getWorkflowStats() {
    const workflows = this.workflowService.getWorkflowRules();
    const activeCount = workflows.filter((w) => w.isActive).length;
    const inactiveCount = workflows.length - activeCount;

    const triggerCounts = workflows.reduce(
      (acc, w) => {
        acc[w.trigger] = (acc[w.trigger] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );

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

  @Get('history/logs')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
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

  @Get('trigger/:trigger')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  async getWorkflowsByTrigger(@Param('trigger') trigger: string) {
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

  @Get(':id')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  async getWorkflow(@Param('id') id: string) {
    const workflow = this.workflowService.getWorkflowRule(id);
    if (!workflow) {
      throw new NotFoundException('Workflow not found');
    }
    return {
      success: true,
      data: workflow,
      message: 'Workflow retrieved successfully',
    };
  }

  @Post()
  @Roles(UserRole.GENERAL_MANAGER)
  @HttpCode(HttpStatus.CREATED)
  async createWorkflow(
    @Body() body: CreateWorkflowDto,
    @CurrentUser('id') userId?: string,
  ) {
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
      action: AuditAction.CREATE,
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

  @Post('trigger/:trigger/run')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER)
  @HttpCode(HttpStatus.OK)
  async triggerWorkflow(
    @Param('trigger') trigger: string,
    @Body() body: TriggerWorkflowDto,
    @CurrentUser('id') userId?: string,
  ) {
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

  @Put(':id')
  @Roles(UserRole.GENERAL_MANAGER)
  @HttpCode(HttpStatus.OK)
  async updateWorkflow(
    @Param('id') id: string,
    @Body() updates: UpdateWorkflowDto,
    @CurrentUser('id') userId?: string,
  ) {
    const workflow = await this.workflowService.updateWorkflowRule(
      id,
      updates as Partial<WorkflowRule>,
    );
    if (!workflow) {
      throw new NotFoundException('Workflow not found');
    }

    await this.auditService.log({
      userId,
      action: AuditAction.UPDATE,
      entityType: 'workflow',
      entityId: id,
      notes: `Updated workflow "${workflow.name}"`,
      newValues: updates as object,
    });

    return {
      success: true,
      data: workflow,
      message: 'Workflow updated successfully',
    };
  }

  @Delete(':id')
  @Roles(UserRole.GENERAL_MANAGER)
  @HttpCode(HttpStatus.OK)
  async deleteWorkflow(@Param('id') id: string, @CurrentUser('id') userId?: string) {
    const deleted = await this.workflowService.deleteWorkflowRule(id);
    if (!deleted) {
      throw new NotFoundException('Workflow not found');
    }

    await this.auditService.log({
      userId,
      action: AuditAction.DELETE,
      entityType: 'workflow',
      entityId: id,
      notes: `Deleted workflow ${id}`,
    });

    return {
      success: true,
      message: 'Workflow deleted successfully',
    };
  }
}
