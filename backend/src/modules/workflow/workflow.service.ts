import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Cron, CronExpression } from '@nestjs/schedule';

export interface WorkflowStep {
  id: string;
  name: string;
  action: string;
  condition?: {
    field: string;
    operator: 'eq' | 'gt' | 'lt' | 'gte' | 'lte' | 'contains';
    value: any;
  };
  params?: Record<string, any>;
}

export interface WorkflowRule {
  id: string;
  name: string;
  trigger: string; // 'order_created', 'payment_received', 'inventory_low', etc.
  condition?: any;
  steps: WorkflowStep[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class WorkflowService {
  private readonly logger = new Logger(WorkflowService.name);
  private workflows: Map<string, WorkflowRule> = new Map();

  constructor(private readonly prisma: PrismaService) {
    this.initializeDefaultWorkflows();
  }

  /**
   * Initialize default workflows
   */
  private initializeDefaultWorkflows() {
    // Workflow: Auto-create roasting job when order confirmed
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

    // Workflow: Low inventory alert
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

    // Workflow: Payment received automation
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

    // Workflow: Quality inspection auto-pass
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

  /**
   * Execute workflow when trigger occurs
   */
  async executeWorkflow(triggerId: string, data: any): Promise<boolean> {
    try {
      const workflow = Array.from(this.workflows.values()).find((w) => w.trigger === triggerId);

      if (!workflow || !workflow.isActive) {
        return false;
      }

      this.logger.log(`Executing workflow: ${workflow.name}`);

      // Check workflow condition
      if (workflow.condition && !this._evaluateCondition(workflow.condition, data)) {
        this.logger.log(`Workflow condition not met: ${workflow.name}`);
        return false;
      }

      // Execute steps sequentially
      for (const step of workflow.steps) {
        const result = await this._executeStep(step, data);
        if (!result) {
          this.logger.warn(`Workflow step failed: ${step.name}`);
          // Continue or fail depending on step configuration
        }
      }

      await this._logWorkflowExecution(workflow.id, data);
      return true;
    } catch (error) {
      this.logger.error('Workflow execution error:', error);
      return false;
    }
  }

  /**
   * Create custom workflow rule
   */
  async createWorkflowRule(rule: Omit<WorkflowRule, 'createdAt' | 'updatedAt'>): Promise<WorkflowRule> {
    try {
      const newRule: WorkflowRule = {
        ...rule,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      this.workflows.set(newRule.id, newRule);
      this.logger.log(`Workflow rule created: ${newRule.name}`);
      return newRule;
    } catch (error) {
      this.logger.error('Create workflow rule error:', error);
      throw error;
    }
  }

  /**
   * Update workflow rule
   */
  async updateWorkflowRule(id: string, updates: Partial<WorkflowRule>): Promise<WorkflowRule | null> {
    try {
      const workflow = this.workflows.get(id);
      if (!workflow) {
        return null;
      }

      const updated: WorkflowRule = {
        ...workflow,
        ...updates,
        updatedAt: new Date(),
      };

      this.workflows.set(id, updated);
      this.logger.log(`Workflow rule updated: ${updated.name}`);
      return updated;
    } catch (error) {
      this.logger.error('Update workflow rule error:', error);
      throw error;
    }
  }

  /**
   * Delete workflow rule
   */
  async deleteWorkflowRule(id: string): Promise<boolean> {
    try {
      const deleted = this.workflows.delete(id);
      if (deleted) {
        this.logger.log(`Workflow rule deleted: ${id}`);
      }
      return deleted;
    } catch (error) {
      this.logger.error('Delete workflow rule error:', error);
      throw error;
    }
  }

  /**
   * Get all workflow rules
   */
  getWorkflowRules(): WorkflowRule[] {
    return Array.from(this.workflows.values());
  }

  /**
   * Get workflow rule by ID
   */
  getWorkflowRule(id: string): WorkflowRule | undefined {
    return this.workflows.get(id);
  }

  /**
   * Get workflow by trigger
   */
  getWorkflowsByTrigger(trigger: string): WorkflowRule[] {
    return Array.from(this.workflows.values()).filter((w) => w.trigger === trigger);
  }

  /**
   * Run automated checks (scheduled job)
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async runAutomatedChecks() {
    try {
      this.logger.debug('Running automated workflow checks');

      // Check for low inventory
      const lowStockLots = await this.prisma.inventoryLot.findMany({
        where: { availableWeightKg: { lt: 100 }, isActive: true },
      });

      for (const lot of lowStockLots) {
        await this.executeWorkflow('inventory_check', {
          lotId: lot.id,
          availableWeight: lot.availableWeightKg,
        });
      }

      // Check for overdue deliveries
      const overdueDeliveries = await this.prisma.deliveryRecord.findMany({
        where: {
          status: { not: 'DELIVERED' },
          scheduledDate: { lt: new Date() },
        },
      });

      for (const delivery of overdueDeliveries) {
        await this.executeWorkflow('delivery_overdue', { deliveryId: delivery.id });
      }

      // Check for pending approvals
      const pendingApprovals = await this.prisma.approval.findMany({
        where: { status: 'PENDING', createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
      });

      for (const approval of pendingApprovals) {
        await this.executeWorkflow('approval_pending_24h', { approvalId: approval.id });
      }
    } catch (error) {
      this.logger.error('Automated checks error:', error);
    }
  }

  /**
   * Get workflow execution history
   */
  async getWorkflowExecutionHistory(limit: number = 50): Promise<any[]> {
    try {
      return (
        (await this.prisma.auditLog.findMany({
          where: { entityType: 'workflow' },
          take: limit,
          orderBy: { createdAt: 'desc' },
        })) || []
      );
    } catch (error) {
      this.logger.error('Get execution history error:', error);
      return [];
    }
  }

  // ────────────────────────────────────────────────────────────────────

  private _evaluateCondition(condition: any, data: any): boolean {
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

  private async _executeStep(step: WorkflowStep, data: any): Promise<boolean> {
    try {
      this.logger.log(`Executing step: ${step.name} (${step.action})`);

      switch (step.action) {
        case 'check_inventory':
          return true; // Placeholder
        case 'create_roasting_job':
          return true; // Placeholder
        case 'send_notification':
          return true; // Placeholder
        case 'create_alert':
          return true; // Placeholder
        case 'suggest_purchase_request':
          return true; // Placeholder
        case 'update_receivable':
          return true; // Placeholder
        case 'send_email':
          return true; // Placeholder
        case 'create_journal_entry':
          return true; // Placeholder
        case 'approve_quality':
          return true; // Placeholder
        case 'release_to_stage':
          return true; // Placeholder
        default:
          return false;
      }
    } catch (error) {
      this.logger.error(`Step execution error: ${step.name}`, error);
      return false;
    }
  }

  private async _logWorkflowExecution(workflowId: string, data: any): Promise<void> {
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
    } catch (error) {
      this.logger.warn('Failed to log workflow execution:', error);
    }
  }
}
