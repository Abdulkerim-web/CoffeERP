"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CustomersService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
let CustomersService = class CustomersService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async create(dto) {
        const existing = await this.prisma.customer.findFirst({
            where: {
                OR: [
                    { phone: dto.phone },
                    { name: { equals: dto.name, mode: 'insensitive' } },
                    ...(dto.tinNumber ? [{ tinNumber: dto.tinNumber }] : []),
                ],
                isActive: true,
            },
        });
        if (existing) {
            throw new common_1.BadRequestException(`A customer with this name, phone, or TIN already exists (${existing.name} - ${existing.customerId}).`);
        }
        const lastCustomer = await this.prisma.customer.findFirst({
            orderBy: { createdAt: 'desc' },
            select: { customerId: true },
        });
        let nextNum = 1;
        if (lastCustomer?.customerId) {
            const match = lastCustomer.customerId.match(/\d+/);
            if (match)
                nextNum = parseInt(match[0], 10) + 1;
        }
        let customerId = `CUST-${String(nextNum).padStart(3, '0')}`;
        while (await this.prisma.customer.findUnique({ where: { customerId } })) {
            nextNum++;
            customerId = `CUST-${String(nextNum).padStart(3, '0')}`;
        }
        return this.prisma.customer.create({
            data: {
                customerId,
                ...dto,
            },
        });
    }
    async findAll(query) {
        const { page = 1, limit = 20, search, sortBy = 'createdAt', order = 'desc', businessType, creditStatus } = query;
        const skip = (page - 1) * limit;
        const where = {
            isActive: true,
            ...(businessType && { businessType }),
            ...(creditStatus && { creditStatus }),
            ...(search && {
                OR: [
                    { name: { contains: search, mode: 'insensitive' } },
                    { customerId: { contains: search, mode: 'insensitive' } },
                    { city: { contains: search, mode: 'insensitive' } },
                    { phone: { contains: search, mode: 'insensitive' } },
                    { contactPerson: { contains: search, mode: 'insensitive' } },
                ],
            }),
        };
        const [customers, total] = await Promise.all([
            this.prisma.customer.findMany({
                where,
                skip,
                take: limit,
                orderBy: { [sortBy]: order },
                include: {
                    customer_branches: { where: { isMain: true } },
                    sales_representative: { select: { id: true, repCode: true, fullName: true, status: true } },
                    _count: { select: { orders: true } },
                },
            }),
            this.prisma.customer.count({ where }),
        ]);
        return (0, pagination_dto_1.paginate)(customers, total, page, limit);
    }
    async findOne(id) {
        const customer = await this.prisma.customer.findUnique({
            where: { id },
            include: {
                customer_branches: true,
                sales_representative: { select: { id: true, repCode: true, fullName: true, status: true } },
                attribution_audits: {
                    orderBy: { correctedAt: 'desc' },
                    take: 10,
                    include: {
                        previous_sales_rep: { select: { repCode: true, fullName: true } },
                        new_sales_rep: { select: { repCode: true, fullName: true } },
                        corrected_by: { select: { name: true, email: true } },
                    },
                },
                customer_sales_reps: { include: { users: { select: { name: true, email: true } } } },
                customer_receivables: { where: { status: { not: 'PAID' } }, take: 5, orderBy: { createdAt: 'desc' } },
                orders: {
                    take: 5,
                    orderBy: { createdAt: 'desc' },
                    select: {
                        id: true,
                        orderNo: true,
                        status: true,
                        totalAmount: true,
                        createdAt: true,
                        deliveryDate: true,
                    },
                },
            },
        });
        if (!customer)
            throw new common_1.NotFoundException(`Customer '${id}' not found.`);
        return customer;
    }
    async update(id, dto) {
        await this.findOne(id);
        return this.prisma.customer.update({ where: { id }, data: dto });
    }
    async addBranch(customerId, branch) {
        return this.prisma.customerBranch.create({ data: { customerId, ...branch } });
    }
    async assignSalesRep(customerId, userId) {
        return this.prisma.customerSalesRep.upsert({
            where: { customerId_userId: { customerId, userId } },
            update: { isActive: true },
            create: { customerId, userId },
        });
    }
    async getReceivables(customerId) {
        const receivables = await this.prisma.customerReceivable.findMany({
            where: { customerId, status: { not: 'PAID' } },
            include: { orders: { select: { orderNo: true } } },
            orderBy: { dueDate: 'asc' },
        });
        const totalBalance = receivables.reduce((sum, r) => sum + r.balance, 0);
        const overdue = receivables.filter((r) => r.dueDate < new Date() && r.status !== 'PAID');
        return {
            receivables,
            totalBalance,
            overdueCount: overdue.length,
            overdueAmount: overdue.reduce((s, r) => s + r.balance, 0),
        };
    }
    async getCustomerOrders(customerId) {
        await this.findOne(customerId);
        return this.prisma.order.findMany({
            where: { customerId },
            orderBy: { createdAt: 'desc' },
            include: {
                order_line_items: {
                    include: {
                        coffee_origins: { select: { id: true, name: true, code: true } },
                        package_sizes: { select: { id: true, name: true, weightKg: true } },
                        packing_materials: { select: { id: true, name: true } },
                    },
                },
                users_orders_createdByIdTousers: { select: { id: true, name: true, email: true } },
                users_orders_approvedByIdTousers: { select: { id: true, name: true, email: true } },
            },
        });
    }
};
exports.CustomersService = CustomersService;
exports.CustomersService = CustomersService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], CustomersService);
//# sourceMappingURL=customers.service.js.map