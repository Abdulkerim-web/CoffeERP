import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { OrdersController } from './orders.controller';

describe('OrdersController Accountant Read-Only RBAC', () => {
  it('blocks ACCOUNTANT from all order mutation endpoints', () => {
    const mutationMethods: (keyof OrdersController)[] = [
      'create',
      'submitForApproval',
      'approve',
      'adjustPrice',
      'reject',
      'cancel',
    ];

    for (const method of mutationMethods) {
      const roles: UserRole[] | undefined = Reflect.getMetadata(
        ROLES_KEY,
        OrdersController.prototype[method],
      );
      expect(roles).toBeDefined();
      expect(roles).not.toContain(UserRole.ACCOUNTANT);
    }
  });
});
