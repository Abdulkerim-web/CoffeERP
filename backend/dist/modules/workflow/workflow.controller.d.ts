import { WorkflowService, WorkflowRule, WorkflowStep } from './workflow.service';
import { AuditService } from '../audit/audit.service';
export declare class WorkflowController {
    private readonly workflowService;
    private readonly auditService;
    private readonly logger;
    constructor(workflowService: WorkflowService, auditService: AuditService);
    getWorkflows(user?: any): Promise<{
        success: boolean;
        data: {
            workflows: WorkflowRule[];
            total: number;
        };
        message: string;
        error?: undefined;
    } | {
        success: boolean;
        error: string;
        message: string;
        data?: undefined;
    }>;
    getWorkflow(id: string, user?: any): Promise<{
        success: boolean;
        error: string;
        message: string;
        data?: undefined;
    } | {
        success: boolean;
        data: WorkflowRule;
        message: string;
        error?: undefined;
    }>;
    createWorkflow(body: {
        id: string;
        name: string;
        trigger: string;
        condition?: any;
        steps: WorkflowStep[];
    }, user?: any): Promise<{
        success: boolean;
        data: WorkflowRule;
        message: string;
        error?: undefined;
    } | {
        success: boolean;
        error: string;
        message: string;
        data?: undefined;
    }>;
    updateWorkflow(id: string, updates: Partial<WorkflowRule>, user?: any): Promise<{
        success: boolean;
        error: string;
        message: string;
        data?: undefined;
    } | {
        success: boolean;
        data: WorkflowRule;
        message: string;
        error?: undefined;
    }>;
    deleteWorkflow(id: string, user?: any): Promise<{
        success: boolean;
        error: string;
        message: string;
    } | {
        success: boolean;
        message: string;
        error?: undefined;
    }>;
    getWorkflowsByTrigger(trigger: string): Promise<{
        success: boolean;
        data: {
            trigger: string;
            workflows: WorkflowRule[];
            total: number;
        };
        message: string;
        error?: undefined;
    } | {
        success: boolean;
        error: string;
        message: string;
        data?: undefined;
    }>;
    getExecutionHistory(user?: any): Promise<{
        success: boolean;
        data: {
            executions: any[];
            total: number;
        };
        message: string;
        error?: undefined;
    } | {
        success: boolean;
        error: string;
        message: string;
        data?: undefined;
    }>;
    getAvailableTemplates(): Promise<{
        success: boolean;
        data: {
            templates: {
                id: string;
                name: string;
                description: string;
                trigger: string;
                icon: string;
            }[];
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
        error?: undefined;
    } | {
        success: boolean;
        error: string;
        message: string;
        data?: undefined;
    }>;
}
