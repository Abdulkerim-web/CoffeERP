"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SkipCustomerBlock = exports.SKIP_CUSTOMER_BLOCK_KEY = void 0;
const common_1 = require("@nestjs/common");
exports.SKIP_CUSTOMER_BLOCK_KEY = 'skipCustomerBlock';
const SkipCustomerBlock = () => (0, common_1.SetMetadata)(exports.SKIP_CUSTOMER_BLOCK_KEY, true);
exports.SkipCustomerBlock = SkipCustomerBlock;
//# sourceMappingURL=skip-customer-block.decorator.js.map