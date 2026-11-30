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
exports.ApprovalsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
let ApprovalsService = class ApprovalsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async findAll(query) {
        const { page = 1, limit = 20, status } = query;
        const skip = (page - 1) * limit;
        const where = {};
        if (status && status !== 'ALL')
            where.status = status;
        const [data, total] = await Promise.all([
            this.prisma.approval.findMany({
                where,
                skip, take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    users_approvals_requestedByIdTousers: { select: { name: true, role: true, employeeId: true } },
                    users_approvals_actionedByIdTousers: { select: { name: true, role: true } },
                },
            }),
            this.prisma.approval.count({ where }),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async findPending(query) {
        return this.findAll({ ...query, status: 'PENDING' });
    }
    async getStats() {
        const [total, pending, approved, rejected] = await Promise.all([
            this.prisma.approval.count(),
            this.prisma.approval.count({ where: { status: 'PENDING' } }),
            this.prisma.approval.count({ where: { status: 'APPROVED' } }),
            this.prisma.approval.count({ where: { status: 'REJECTED' } }),
        ]);
        return { total, pending, approved, rejected };
    }
    async getPendingCount() {
        return this.prisma.approval.count({ where: { status: 'PENDING' } });
    }
    async approve(id, actionedById, comments) {
        return this.prisma.approval.update({
            where: { id },
            data: { status: 'APPROVED', actionedById, actionedAt: new Date(), ...(comments && { comments }) },
        });
    }
    async reject(id, actionedById, reason) {
        return this.prisma.approval.update({
            where: { id },
            data: { status: 'REJECTED', actionedById, actionedAt: new Date(), rejectionReason: reason },
        });
    }
};
exports.ApprovalsService = ApprovalsService;
exports.ApprovalsService = ApprovalsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ApprovalsService);
//# sourceMappingURL=approvals.service.js.map