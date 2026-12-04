"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
jest.mock('@nestjs/schedule', () => ({
    Cron: () => () => { },
    CronExpression: { EVERY_5_MINUTES: '*/5 * * * *' },
}));
const common_1 = require("@nestjs/common");
const workflow_controller_1 = require("./workflow.controller");
const workflow_service_1 = require("./workflow.service");
describe('WorkflowModule', () => {
    let service;
    let controller;
    let prismaMock;
    let auditMock;
    let notifMock;
    beforeEach(() => {
        prismaMock = {
            systemSetting: {
                findUnique: jest.fn().mockResolvedValue(null),
                upsert: jest.fn().mockResolvedValue({}),
            },
            inventoryLot: {
                findMany: jest.fn().mockResolvedValue([]),
                count: jest.fn().mockResolvedValue(2),
            },
            deliveryRecord: { findMany: jest.fn().mockResolvedValue([]) },
            approval: { findMany: jest.fn().mockResolvedValue([]) },
            auditLog: {
                findMany: jest.fn().mockResolvedValue([
                    { id: 'log-1', entityType: 'workflow', entityId: 'order-to-roasting', notes: 'Executed' },
                ]),
                create: jest.fn().mockResolvedValue({}),
            },
        };
        auditMock = { log: jest.fn().mockResolvedValue(undefined) };
        notifMock = { notifyRolesIdempotent: jest.fn().mockResolvedValue(undefined) };
        service = new workflow_service_1.WorkflowService(prismaMock, notifMock);
        controller = new workflow_controller_1.WorkflowController(service, auditMock);
    });
    it('returns default workflows, stats, templates, and history', async () => {
        const listRes = await controller.getWorkflows();
        expect(listRes.success).toBe(true);
        expect(listRes.data.workflows.length).toBeGreaterThanOrEqual(4);
        const statsRes = await controller.getWorkflowStats();
        expect(statsRes.data.totalWorkflows).toBe(listRes.data.workflows.length);
        expect(statsRes.data.activeWorkflows).toBe(listRes.data.workflows.length);
        const tplRes = await controller.getAvailableTemplates();
        expect(tplRes.data.templates.length).toBeGreaterThanOrEqual(4);
        const histRes = await controller.getExecutionHistory();
        expect(histRes.data.executions).toHaveLength(1);
    });
    it('creates, updates, triggers, and deletes a custom workflow rule cleanly', async () => {
        const created = await controller.createWorkflow({
            name: 'Custom VIP Order Alert',
            trigger: 'order_confirmed',
            steps: [{ id: 's1', name: 'Notify GM', action: 'send_notification' }],
        }, 'user-gm');
        expect(created.success).toBe(true);
        const id = created.data.id;
        const updated = await controller.updateWorkflow(id, { isActive: false }, 'user-gm');
        expect(updated.data.isActive).toBe(false);
        const deleted = await controller.deleteWorkflow(id, 'user-gm');
        expect(deleted.success).toBe(true);
        await expect(controller.getWorkflow(id)).rejects.toThrow(common_1.NotFoundException);
    });
});
//# sourceMappingURL=workflow.controller.spec.js.map