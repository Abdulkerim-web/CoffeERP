import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class MachinesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: PaginationDto) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.machine.findMany({ skip, take: limit, orderBy: { name: 'asc' },
        include: { maintenance_logs: { take: 1, orderBy: { performedAt: 'desc' } } } }),
      this.prisma.machine.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async findOne(id: string) {
    const m = await this.prisma.machine.findUnique({ where: { id },
      include: { maintenance_logs: { orderBy: { performedAt: 'desc' }, take: 10 } } });
    if (!m) throw new NotFoundException('Machine not found');
    return m;
  }

  async create(data: any) {
    const count = await this.prisma.machine.count();
    // Use timestamp to avoid unique constraint collisions
    const machineId = `MCH-${String(count + 1).padStart(3, '0')}-${Date.now().toString(36).toUpperCase().slice(-3)}`;
    return this.prisma.machine.create({ data: { machineId, name:data.name, type:data.type, brand:data.brand, model:data.model, serialNumber:data.serialNumber, capacity:data.capacity, status:data.status||'IDLE', location:data.location, notes:data.notes } });
  }

  async updateStatus(id: string, status: string) {
    await this.findOne(id);
    return this.prisma.machine.update({ where: { id }, data: { status: status as any } });
  }

  async addMaintenanceLog(machineId: string, data: any) {
    await this.findOne(machineId);
    return this.prisma.maintenanceLog.create({ data: { machineId, ...data } });
  }

  async getStatusSummary() {
    const machines = await this.prisma.machine.findMany();
    return {
      total: machines.length,
      active: machines.filter((m: any) => m.status === 'ACTIVE').length,
      idle: machines.filter((m: any) => m.status === 'IDLE').length,
      maintenance: machines.filter((m: any) => m.status === 'MAINTENANCE').length,
      machines,
    };
  }
}