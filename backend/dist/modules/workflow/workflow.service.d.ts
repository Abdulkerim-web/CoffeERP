import { OnModuleInit } from '@nestjs/common';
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
export declare class WorkflowService implements OnModuleInit {
    private readonly prisma;
    private readonly notificationsService?;
    private readonly logger;
    private workflows;
    constructor(prisma: PrismaService, notificationsService?: NotificationsService | undefined);
    onModuleInit(): Promise<void>;
    private loadPersistedWorkflows;
    private persistWorkflows;
    private initializeDefaultWorkflows;
    executeWorkflow(triggerId: string, data: Record<string, unknown>): Promise<boolean>;
    createWorkflowRule(rule: Omit<WorkflowRule, 'createdAt' | 'updatedAt' | 'id'> & {
        id?: string;
    }): Promise<WorkflowRule>;
    updateWorkflowRule(id: string, updates: Partial<WorkflowRule>): Promise<WorkflowRule | null>;
    deleteWorkflowRule(id: string): Promise<boolean>;
    getWorkflowRules(): WorkflowRule[];
    getWorkflowRule(id: string): WorkflowRule | undefined;
    getWorkflowsByTrigger(trigger: string): WorkflowRule[];
    runAutomatedChecks(): Promise<void>;
    getWorkflowExecutionHistory(limit?: number): Promise<({
        users: {
            name: string;
        } | null;
    } & {
        id: string;
        createdAt: Date;
        notes: string | null;
        userId: string | null;
        ipAddress: string | null;
        userAgent: string | null;
        action: import(".prisma/client").$Enums.AuditAction;
        entityType: string;
        entityId: string | null;
        entityNo: string | null;
        oldValues: import("@prisma/client/runtime/library").JsonValue | null;
        newValues: import("@prisma/client/runtime/library").JsonValue | null;
    })[]>;
    private _evaluateCondition;
    private _executeStep;
    private _logWorkflowExecution;
}
