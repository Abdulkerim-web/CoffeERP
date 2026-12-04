import { AuditService } from '../audit/audit.service';
import { CreateWorkflowDto, TriggerWorkflowDto, UpdateWorkflowDto } from './dto/workflow.dto';
import { WorkflowRule, WorkflowService } from './workflow.service';
export declare class WorkflowController {
    private readonly workflowService;
    private readonly auditService;
    private readonly logger;
    constructor(workflowService: WorkflowService, auditService: AuditService);
    getWorkflows(): Promise<{
        success: boolean;
        data: {
            workflows: WorkflowRule[];
            total: number;
        };
        message: string;
    }>;
    getAvailableTemplates(): Promise<{
        success: boolean;
        data: {
            templates: ({
                id: string;
                name: string;
                description: string;
                trigger: string;
                icon: string;
                steps: ({
                    id: string;
                    name: string;
                    action: string;
                    params?: undefined;
                } | {
                    id: string;
                    name: string;
                    action: string;
                    params: {
                        recipient: string;
                    };
                })[];
            } | {
                id: string;
                name: string;
                description: string;
                trigger: string;
                icon: string;
                steps: ({
                    id: string;
                    name: string;
                    action: string;
                    params: {
                        priority: string;
                        recipient?: undefined;
                    };
                } | {
                    id: string;
                    name: string;
                    action: string;
                    params: {
                        recipient: string;
                        priority?: undefined;
                    };
                })[];
            })[];
        };
        message: string;
    }>;
    getWorkflowStats(): Promise<{
        success: boolean;
        data: {
            totalWorkflows: number;
            activeWorkflows: number;
            inactiveWorkflows: number;
            triggerCounts: Record<string, number>;
        };
        message: string;
    }>;
    getExecutionHistory(): Promise<{
        success: boolean;
        data: {
            executions: ({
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
            })[];
            total: number;
        };
        message: string;
    }>;
    getWorkflowsByTrigger(trigger: string): Promise<{
        success: boolean;
        data: {
            trigger: string;
            workflows: WorkflowRule[];
            total: number;
        };
        message: string;
    }>;
    getWorkflow(id: string): Promise<{
        success: boolean;
        data: WorkflowRule;
        message: string;
    }>;
    createWorkflow(body: CreateWorkflowDto, userId?: string): Promise<{
        success: boolean;
        data: WorkflowRule;
        message: string;
    }>;
    triggerWorkflow(trigger: string, body: TriggerWorkflowDto, userId?: string): Promise<{
        success: boolean;
        data: {
            trigger: string;
            executed: boolean;
        };
        message: string;
    }>;
    updateWorkflow(id: string, updates: UpdateWorkflowDto, userId?: string): Promise<{
        success: boolean;
        data: WorkflowRule;
        message: string;
    }>;
    deleteWorkflow(id: string, userId?: string): Promise<{
        success: boolean;
        message: string;
    }>;
}
