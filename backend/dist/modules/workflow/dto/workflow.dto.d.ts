export declare class WorkflowConditionDto {
    field: string;
    operator: 'eq' | 'gt' | 'lt' | 'gte' | 'lte' | 'contains';
    value?: unknown;
}
export declare class WorkflowStepDto {
    id: string;
    name: string;
    action: string;
    condition?: WorkflowConditionDto;
    params?: Record<string, unknown>;
}
export declare class CreateWorkflowDto {
    id?: string;
    name: string;
    trigger: string;
    condition?: WorkflowConditionDto;
    steps: WorkflowStepDto[];
    isActive?: boolean;
}
export declare class UpdateWorkflowDto {
    name?: string;
    trigger?: string;
    condition?: WorkflowConditionDto;
    steps?: WorkflowStepDto[];
    isActive?: boolean;
}
export declare class TriggerWorkflowDto {
    payload?: Record<string, unknown>;
}
