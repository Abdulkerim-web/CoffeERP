"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const roles_decorator_1 = require("../../common/decorators/roles.decorator");
const client_1 = require("@prisma/client");
const orders_controller_1 = require("./orders.controller");
describe('OrdersController Accountant Read-Only RBAC', () => {
    it('blocks ACCOUNTANT from all order mutation endpoints', () => {
        const mutationMethods = [
            'create',
            'submitForApproval',
            'approve',
            'adjustPrice',
            'reject',
            'cancel',
        ];
        for (const method of mutationMethods) {
            const roles = Reflect.getMetadata(roles_decorator_1.ROLES_KEY, orders_controller_1.OrdersController.prototype[method]);
            expect(roles).toBeDefined();
            expect(roles).not.toContain(client_1.UserRole.ACCOUNTANT);
        }
    });
});
//# sourceMappingURL=orders.controller.spec.js.map