import { SetMetadata } from '@nestjs/common';

/**
 * Marks a route handler or controller as exempt from BlockCustomerGuard.
 *
 * Use this on:
 *  - Public authentication endpoints (login, refresh)
 *  - Portal-prefixed controllers (when the portal module is added)
 *  - Any endpoint that CUSTOMER-role users are explicitly permitted to call
 *
 * @example
 *   @SkipCustomerBlock()
 *   @Post('login')
 *   async login() { ... }
 */
export const SKIP_CUSTOMER_BLOCK_KEY = 'skipCustomerBlock';
export const SkipCustomerBlock = () => SetMetadata(SKIP_CUSTOMER_BLOCK_KEY, true);
