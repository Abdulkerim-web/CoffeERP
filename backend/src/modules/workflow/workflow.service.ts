import { Injectable, Logger, OnModuleInit, Optional } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AuditAction, NotificationType, UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

export interface WorkflowStep {
  id: string;
  name: string;
  action: string;
  condition?: {
    field: string;
    operator: 'eq' | 'gt' | 'lt' | 'gte' | 'lte' | 'contains';
    value?: unknown;
  };
  params?: Record<string, unknown>;
}

export interface WorkflowRule {
  id: string;
  name: string;
  trigger: string;
  condition?: {
    field?: string;
    operator?: 'eq' | 'gt' | 'lt' | 'gte' | 'lte' | 'contains';
    value?: unknown;
  };
  steps: WorkflowStep[];
  isActive: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

const WORKFLOW_SETTINGS_KEY = 'WORKFLOW_RULES_CONFIG';

@Injectable()
export class WorkflowService implements OnModuleInit {
  private readonly logger = new Logger(WorkflowService.name);
  private workflows: Map<string, WorkflowRule> = new Map();

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {
    this.initializeDefaultWorkflows();
  }

  async onModuleInit() {
    await this.loadPersistedWorkflows();
  }

  private async loadPersistedWorkflows(): Promise<void> {
    try {
      const setting = await this.prisma.systemSetting.findUnique({
        where: { key: WORKFLOW_SETTINGS_KEY },
      });
      if (setting?.value) {
        const parsed = JSON.parse(setting.value) as WorkflowRule[];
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
    } catch (error) {
      this.logger.warn('Using default in-memory workflow rules:', error);
    }
  }

  private async persistWorkflows(): Promise<void> {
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
    } catch (error) {
      this.logger.warn('Could not persist workflow rules to system_settings:', error);
    }
  }

  private initializeDefaultWorkflows() {
    const now = new Date();
    const defaults: WorkflowRule[] = [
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

  async executeWorkflow(triggerId: string, data: Record<string, unknown>): Promise<boolean> {
    try {
      const matching = Array.from(this.workflows.values()).filter(
        (w) => w.trigger === triggerId && w.isActive,
      );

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
          if (ok) completedSteps++;
        }

        await this._logWorkflowExecution(workflow, { ...data, completedSteps });
        executedAny = true;
      }

      return executedAny;
    } catch (error) {
      this.logger.error('Workflow execution error:', error);
      return false;
    }
  }

  async createWorkflowRule(
    rule: Omit<WorkflowRule, 'createdAt' | 'updatedAt' | 'id'> & { id?: string },
  ): Promise<WorkflowRule> {
    const slug =
      rule.id?.trim() ||
      `${rule.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}-${Date.now().toString(36)}`;

    const newRule: WorkflowRule = {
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

  async updateWorkflowRule(id: string, updates: Partial<WorkflowRule>): Promise<WorkflowRule | null> {
    const workflow = this.workflows.get(id);
    if (!workflow) return null;

    const updated: WorkflowRule = {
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

  async deleteWorkflowRule(id: string): Promise<boolean> {
    const deleted = this.workflows.delete(id);
    if (deleted) {
      await this.persistWorkflows();
      this.logger.log(`Workflow rule deleted: ${id}`);
    }
    return deleted;
  }

  getWorkflowRules(): WorkflowRule[] {
    return Array.from(this.workflows.values());
  }

  getWorkflowRule(id: string): WorkflowRule | undefined {
    return this.workflows.get(id);
  }

  getWorkflowsByTrigger(trigger: string): WorkflowRule[] {
    return Array.from(this.workflows.values()).filter((w) => w.trigger === trigger);
  }

  @Cron(CronExpression.EVERY_5_MINUTES)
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
    } catch (error) {
      this.logger.error('Automated checks error:', error);
    }
  }

  async getWorkflowExecutionHistory(limit: number = 50) {
    try {
      return await this.prisma.auditLog.findMany({
        where: { entityType: 'workflow' },
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { users: { select: { name: true } } },
      });
    } catch (error) {
      this.logger.error('Get execution history error:', error);
      return [];
    }
  }

  private _evaluateCondition(
    condition: NonNullable<WorkflowRule['condition']>,
    data: Record<string, unknown>,
  ): boolean {
    if (!condition.field || !condition.operator) return true;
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

  private async _executeStep(
    workflow: WorkflowRule,
    step: WorkflowStep,
    data: Record<string, unknown>,
  ): Promise<boolean> {
    try {
      this.logger.log(`Executing step: ${step.name} (${step.action})`);

      if (step.action === 'send_notification' || step.action === 'create_alert') {
        const recipientRaw = String(step.params?.recipient || 'GENERAL_MANAGER').toUpperCase();
        const roleMap: Record<string, UserRole> = {
          HEAD_ROASTER: UserRole.HEAD_ROASTER,
          INVENTORY_MANAGER: UserRole.INVENTORY_MANAGER,
          ACCOUNTANT: UserRole.ACCOUNTANT,
          STORE_KEEPER: UserRole.STORE_KEEPER,
          OPERATIONS_MANAGER: UserRole.OPERATIONS_MANAGER,
          GENERAL_MANAGER: UserRole.GENERAL_MANAGER,
          HR_MANAGER: UserRole.HR_MANAGER,
        };
        const targetRole = roleMap[recipientRaw] ?? UserRole.GENERAL_MANAGER;

        const notifType: NotificationType =
          workflow.trigger.includes('inventory') || step.action === 'create_alert'
            ? NotificationType.STOCK_ALERT
            : workflow.trigger.includes('order')
              ? NotificationType.ORDER
              : workflow.trigger.includes('payment')
                ? NotificationType.PAYMENT
                : workflow.trigger.includes('quality')
                  ? NotificationType.QC_UPDATE
                  : NotificationType.GENERAL;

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
    } catch (error) {
      this.logger.error(`Step execution error: ${step.name}`, error);
      return false;
    }
  }

  private async _logWorkflowExecution(
    workflow: WorkflowRule,
    data: Record<string, unknown>,
  ): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          userId: typeof data?.userId === 'string' ? data.userId : null,
          action: AuditAction.EXPORT,
          entityType: 'workflow',
          entityId: workflow.id,
          entityNo: workflow.trigger,
          notes: `Executed "${workflow.name}" (${workflow.trigger})`,
          newValues: data as object,
        },
      });
    } catch (error) {
      this.logger.warn('Failed to log workflow execution:', error);
    }
  }
}
