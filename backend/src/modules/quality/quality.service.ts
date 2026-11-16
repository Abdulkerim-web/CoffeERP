import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateInspectionDto } from './dto/create-inspection.dto';
import { CreateCuppingDto } from './dto/create-cupping.dto';
import { SubmitCuppingScoreDto } from './dto/submit-cupping-score.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class QualityService {
  constructor(private readonly prisma: PrismaService) {}

  async createInspection(dto: CreateInspectionDto, inspectorId: string) {
    const count = await this.prisma.qualityInspection.count();
    const inspectionNo = `QC-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
    return this.prisma.qualityInspection.create({
      data: { inspectionNo, inspectorId, ...dto },
      include: { coffee_origins: { select: { name: true } }, users: { select: { name: true } } },
    });
  }

  async passInspection(id: string) {
    const inspection = await this.prisma.qualityInspection.findUnique({ 
      where: { id },
      include: { 
        receiving_records: { 
          include: { suppliers: true } 
        } 
      }
    });

    if (!inspection) {
      throw new NotFoundException('Inspection not found.');
    }

    if (inspection.result !== 'PENDING') {
      throw new BadRequestException('Inspection already finalized.');
    }

    // Calculate overall score based on defects and ratings
    const defectScore = inspection.primaryDefects * 5 + inspection.secondaryDefects * 2;
    const qualityScore = (inspection.colorRating + inspection.smellRating) / 2;
    const overallScore = Math.max(0, 100 - defectScore + (qualityScore * 5));

    // Determine grade based on defects and quality
    let grade: string = 'GRADE_3';
    if (defectScore === 0 && qualityScore >= 4.5) grade = 'SPECIALTY';
    else if (defectScore <= 5 && qualityScore >= 4) grade = 'PREMIUM';
    else if (defectScore <= 10) grade = 'GRADE_1';
    else if (defectScore <= 20) grade = 'GRADE_2';

    return this.prisma.qualityInspection.update({
      where: { id },
      data: { 
        result: 'PASSED', 
        overallScore,
        grade: grade as any,
        inspectedAt: new Date() 
      },
      include: {
        receiving_records: true,
        coffee_origins: { select: { name: true } },
        users: { select: { name: true } },
      },
    });
  }

  async rejectInspection(id: string, notes: string) {
    const inspection = await this.prisma.qualityInspection.findUnique({ 
      where: { id },
      include: {
        receiving_records: { 
          include: { suppliers: true } 
        },
        coffee_origins: true,
      }
    });

    if (!inspection) {
      throw new NotFoundException('Inspection not found.');
    }

    if (inspection.result !== 'PENDING') {
      throw new BadRequestException('Inspection already finalized.');
    }

    return this.prisma.$transaction(async (tx) => {
      // Update inspection to REJECTED
      const rejectedInspection = await tx.qualityInspection.update({
        where: { id },
        data: { 
          result: 'REJECTED', 
          notes,
          inspectedAt: new Date(),
        },
        include: {
          receiving_records: true,
          coffee_origins: { select: { name: true } },
          users: { select: { name: true } },
        },
      });

      // Create notification for managers about failed inspection
      const managers = await tx.user.findMany({
        where: {
          role: { in: ['GENERAL_MANAGER', 'OPERATIONS_MANAGER', 'INVENTORY_MANAGER'] },
          status: 'ACTIVE',
        },
        select: { id: true },
      });

      // Notify each manager
      for (const manager of managers) {
        await tx.notification.create({
          data: {
            userId: manager.id,
            type: 'STOCK_ALERT',
            title: 'Quality Inspection Failed',
            message: `Shipment from ${inspection.receiving_records.suppliers.name} failed quality inspection. GRN: ${inspection.receiving_records.grnNo}. Reason: ${notes}`,
            entityType: 'quality_inspection',
            entityId: id,
          },
        });
      }

      return rejectedInspection;
    });
  }

  async findAllInspections(query: PaginationDto) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.qualityInspection.findMany({
        skip, take: limit, orderBy: { createdAt: 'desc' },
        include: { coffee_origins: { select: { name: true } }, users: { select: { name: true } } },
      }),
      this.prisma.qualityInspection.count(),
    ]);
    return paginate(data, total, page, limit);
  }

  async createCupping(dto: CreateCuppingDto, cuppingLeadId: string) {
    const count = await this.prisma.cuppingSession.count();
    const sessionNo = `CUP-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`;
    return this.prisma.cuppingSession.create({
      data: { sessionNo, cuppingLeadId, ...dto },
      include: { coffee_origins: { select: { name: true } }, users: { select: { name: true } } },
    });
  }

  async submitCuppingScore(id: string, dto: SubmitCuppingScoreDto) {
    const session = await this.prisma.cuppingSession.findUnique({ where: { id } });
    if (!session) throw new NotFoundException('Cupping session not found.');
    if (session.isFinalized) throw new BadRequestException('Session already finalized.');
    return this.prisma.cuppingSession.update({ where: { id }, data: dto });
  }

  async finalizeCupping(id: string) {
    const session = await this.prisma.cuppingSession.findUnique({ where: { id } });
    if (!session) throw new NotFoundException('Cupping session not found.');
    if (session.isFinalized) throw new BadRequestException('Session already finalized.');
    // SCA final score = sum of all attributes - defects penalty
    const finalScore =
      session.fragranceAroma + session.flavor + session.aftertaste +
      session.acidity + session.body + session.balance +
      session.uniformity + session.cleanCup + session.sweetness +
      session.overall - session.defectsPenalty + 36; // SCA base 36
    let grade = 'BELOW_GRADE';
    if (finalScore >= 80) grade = 'SPECIALTY';
    else if (finalScore >= 75) grade = 'PREMIUM';
    else if (finalScore >= 70) grade = 'GRADE_1';
    else if (finalScore >= 65) grade = 'GRADE_2';
    else if (finalScore >= 60) grade = 'GRADE_3';
    return this.prisma.cuppingSession.update({
      where: { id },
      data: { finalScore, grade: grade as any, isFinalized: true },
    });
  }

  async findAllCuppings(query: PaginationDto) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.cuppingSession.findMany({
        skip, take: limit, orderBy: { createdAt: 'desc' },
        include: { coffee_origins: { select: { name: true } }, users: { select: { name: true } } },
      }),
      this.prisma.cuppingSession.count(),
    ]);
    return paginate(data, total, page, limit);
  }
}
