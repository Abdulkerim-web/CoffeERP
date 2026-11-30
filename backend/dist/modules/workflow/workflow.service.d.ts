import { PrismaService } from '../../prisma/prisma.service';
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
    trigger: string;
    condition?: any;
    steps: WorkflowStep[];
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}
export declare class WorkflowService {
    private readonly prisma;
    private readonly logger;
    private workflows;
    constructor(prisma: PrismaService);
    private initializeDefaultWorkflows;
    executeWorkflow(triggerId: string, data: any): Promise<boolean>;
    createWorkflowRule(rule: Omit<WorkflowRule, 'createdAt' | 'updatedAt'>): Promise<WorkflowRule>;
    updateWorkflowRule(id: string, updates: Partial<WorkflowRule>): Promise<WorkflowRule | null>;
    deleteWorkflowRule(id: string): Promise<boolean>;
    getWorkflowRules(): WorkflowRule[];
    getWorkflowRule(id: string): WorkflowRule | undefined;
    getWorkflowsByTrigger(trigger: string): WorkflowRule[];
    runAutomatedChecks(): Promise<void>;
    getWorkflowExecutionHistory(limit?: number): Promise<any[]>;
    private _evaluateCondition;
    private _executeStep;
    private _logWorkflowExecution;
}
