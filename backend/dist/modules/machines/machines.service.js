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
exports.MachinesService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
let MachinesService = class MachinesService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async findAll(query) {
        const { page = 1, limit = 20 } = query;
        const skip = (page - 1) * limit;
        const [data, total] = await Promise.all([
            this.prisma.machine.findMany({ skip, take: limit, orderBy: { name: 'asc' },
                include: { maintenance_logs: { take: 1, orderBy: { performedAt: 'desc' } } } }),
            this.prisma.machine.count(),
        ]);
        return (0, pagination_dto_1.paginate)(data, total, page, limit);
    }
    async findOne(id) {
        const m = await this.prisma.machine.findUnique({ where: { id },
            include: { maintenance_logs: { orderBy: { performedAt: 'desc' }, take: 10 } } });
        if (!m)
            throw new common_1.NotFoundException('Machine not found');
        return m;
    }
    async create(data) {
        const count = await this.prisma.machine.count();
        const machineId = `MCH-${String(count + 1).padStart(3, '0')}-${Date.now().toString(36).toUpperCase().slice(-3)}`;
        return this.prisma.machine.create({ data: { machineId, name: data.name, type: data.type, brand: data.brand, model: data.model, serialNumber: data.serialNumber, capacity: data.capacity, status: data.status || 'IDLE', location: data.location, notes: data.notes } });
    }
    async updateStatus(id, status) {
        await this.findOne(id);
        return this.prisma.machine.update({ where: { id }, data: { status: status } });
    }
    async addMaintenanceLog(machineId, data) {
        await this.findOne(machineId);
        return this.prisma.maintenanceLog.create({ data: { machineId, ...data } });
    }
    async getStatusSummary() {
        const machines = await this.prisma.machine.findMany();
        return {
            total: machines.length,
            active: machines.filter((m) => m.status === 'ACTIVE').length,
            idle: machines.filter((m) => m.status === 'IDLE').length,
            maintenance: machines.filter((m) => m.status === 'MAINTENANCE').length,
            machines,
        };
    }
};
exports.MachinesService = MachinesService;
exports.MachinesService = MachinesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], MachinesService);
//# sourceMappingURL=machines.service.js.map