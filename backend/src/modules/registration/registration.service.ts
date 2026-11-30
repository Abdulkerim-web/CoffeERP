import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import {
  CreateCustomerRegistrationDto,
  ReviewRegistrationDto,
} from './dto/registration.dto';

@Injectable()
export class RegistrationService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Public Registration ──────────────────────────────────────────────────

  async submitApplication(dto: CreateCustomerRegistrationDto) {
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Passwords do not match.');
    }

    const email = dto.email.toLowerCase().trim();

    // Prevent duplicate email in users or active/pending applications
    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw new ConflictException('An account with this email already exists.');
    }

    const existingAppByEmail = await this.prisma.customerRegistrationApplication.findFirst({
      where: {
        email,
        status: { in: ['PENDING', 'APPROVED'] },
      },
    });
    if (existingAppByEmail) {
      throw new ConflictException(
        existingAppByEmail.status === 'PENDING'
          ? 'A registration application with this email is already pending review.'
          : 'An approved registration already exists for this email.',
      );
    }

    // Prevent duplicate TIN if provided
    if (dto.tinNumber) {
      const existingCustomerTin = await this.prisma.customer.findFirst({
        where: { tinNumber: dto.tinNumber, isActive: true },
      });
      if (existingCustomerTin) {
        throw new ConflictException('A business with this TIN number is already registered.');
      }

      const existingAppTin = await this.prisma.customerRegistrationApplication.findFirst({
        where: {
          tinNumber: dto.tinNumber,
          status: { in: ['PENDING', 'APPROVED'] },
        },
      });
      if (existingAppTin) {
        throw new ConflictException('A registration application with this TIN number already exists.');
      }
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const referenceNo = await this.generateReferenceNo();
    const statusToken = crypto.randomUUID();

    // Validate optional Sales Representative ID on backend (authoritative)
    let salesRepresentativeId: string | null = null;
    let salesRepCodeEntered: string | null = null;
    if (dto.salesRepCode) {
      const normalizedCode = dto.salesRepCode.trim().toUpperCase();
      const rep = await this.prisma.salesRepresentative.findUnique({
        where: { repCode: normalizedCode },
        select: { id: true, repCode: true, status: true },
      });
      if (!rep) {
        throw new BadRequestException(`Sales Representative ID '${normalizedCode}' does not exist.`);
      }
      if (rep.status !== 'ACTIVE') {
        throw new BadRequestException(`Sales Representative '${normalizedCode}' is currently inactive.`);
      }
      salesRepresentativeId = rep.id;
      salesRepCodeEntered = rep.repCode;
    }

    const application = await this.prisma.customerRegistrationApplication.create({
      data: {
        referenceNo,
        status: 'PENDING',
        statusToken,
        businessName: dto.businessName,
        businessType: dto.businessType,
        tinNumber: dto.tinNumber ?? null,
        address: dto.address,
        city: dto.city,
        contactName: dto.contactName,
        email,
        phone: dto.phone,
        alternatePhone: dto.alternatePhone ?? null,
        passwordHash,
        message: dto.message ?? null,
        salesRepresentativeId,
        salesRepCodeEntered,
      },
      select: {
        id: true,
        referenceNo: true,
        status: true,
        statusToken: true,
        businessName: true,
        contactName: true,
        salesRepCodeEntered: true,
        submittedAt: true,
      },
    });

    // Notify all active General Managers & Operations Managers
    const managers = await this.prisma.user.findMany({
      where: {
        role: { in: ['GENERAL_MANAGER', 'OPERATIONS_MANAGER'] },
        status: 'ACTIVE',
      },
      select: { id: true },
    });

    if (managers.length > 0) {
      await this.prisma.notification.createMany({
        data: managers.map((m) => ({
          userId: m.id,
          type: 'APPROVAL',
          title: 'New Customer Registration Request',
          message: `${dto.businessName} (${dto.contactName}) submitted a customer registration (${referenceNo}) awaiting review.`,
          entityType: 'CUSTOMER_REGISTRATION',
          entityId: application.id,
        })),
      });
    }

    return application;
  }

  // ─── Public Status Check ──────────────────────────────────────────────────

  async getPublicStatus(referenceNo: string, token?: string, email?: string) {
    if (!referenceNo) {
      throw new BadRequestException('Registration reference number is required.');
    }
    if (!token && !email) {
      throw new ForbiddenException('Verification token or email is required to view application status.');
    }

    const app = await this.prisma.customerRegistrationApplication.findUnique({
      where: { referenceNo: referenceNo.trim() },
      select: {
        referenceNo: true,
        status: true,
        statusToken: true,
        email: true,
        businessName: true,
        contactName: true,
        submittedAt: true,
        reviewedAt: true,
      },
    });

    if (!app) {
      throw new NotFoundException('Registration application not found.');
    }

    const tokenMatches = Boolean(token && app.statusToken === token.trim());
    const emailMatches = Boolean(email && app.email.toLowerCase() === email.toLowerCase().trim());

    if (!tokenMatches && !emailMatches) {
      throw new ForbiddenException('Invalid verification credentials for this registration.');
    }

    // Never expose internal notes, passwordHash, or tokens in status response
    return {
      referenceNo: app.referenceNo,
      status: app.status,
      businessName: app.businessName,
      contactName: app.contactName,
      submittedAt: app.submittedAt,
      reviewedAt: app.reviewedAt,
    };
  }

  // ─── Manager Interface ────────────────────────────────────────────────────

  async listApplications(status?: string, search?: string) {
    const where: any = {};
    if (status && ['PENDING', 'APPROVED', 'DENIED'].includes(status)) {
      where.status = status;
    }
    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { businessName: { contains: q, mode: 'insensitive' } },
        { contactName: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { referenceNo: { contains: q, mode: 'insensitive' } },
      ];
    }

    const items = await this.prisma.customerRegistrationApplication.findMany({
      where,
      select: {
        id: true,
        referenceNo: true,
        status: true,
        businessName: true,
        businessType: true,
        tinNumber: true,
        address: true,
        city: true,
        contactName: true,
        email: true,
        phone: true,
        alternatePhone: true,
        message: true,
        submittedAt: true,
        reviewedAt: true,
        reviewNotes: true,
        customerId: true,
        userId: true,
        salesRepresentativeId: true,
        salesRepCodeEntered: true,
        sales_representative: { select: { id: true, repCode: true, fullName: true, status: true } },
        reviewed_by: { select: { id: true, name: true, email: true } },
      },
      orderBy: [{ submittedAt: 'desc' }],
    });

    // Sort PENDING applications prominently to the top
    items.sort((a, b) => {
      if (a.status === 'PENDING' && b.status !== 'PENDING') return -1;
      if (a.status !== 'PENDING' && b.status === 'PENDING') return 1;
      return new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime();
    });

    return items;
  }

  async getPendingCount() {
    const count = await this.prisma.customerRegistrationApplication.count({
      where: { status: 'PENDING' },
    });
    return { count };
  }

  async getApplicationById(id: string) {
    const app = await this.prisma.customerRegistrationApplication.findUnique({
      where: { id },
      select: {
        id: true,
        referenceNo: true,
        status: true,
        businessName: true,
        businessType: true,
        tinNumber: true,
        address: true,
        city: true,
        contactName: true,
        email: true,
        phone: true,
        alternatePhone: true,
        message: true,
        submittedAt: true,
        reviewedAt: true,
        reviewNotes: true,
        customerId: true,
        userId: true,
        salesRepresentativeId: true,
        salesRepCodeEntered: true,
        sales_representative: { select: { id: true, repCode: true, fullName: true, status: true } },
        reviewed_by: { select: { id: true, name: true, email: true } },
        customer: { select: { id: true, customerId: true, name: true, portalIsActive: true } },
      },
    });

    if (!app) {
      throw new NotFoundException('Registration application not found.');
    }
    return app;
  }

  async approveApplication(id: string, managerUserId: string, dto: ReviewRegistrationDto) {
    return this.prisma.$transaction(async (tx) => {
      const app = await tx.customerRegistrationApplication.findUnique({
        where: { id },
      });
      if (!app) {
        throw new NotFoundException('Registration application not found.');
      }

      // Safe idempotency if manager submits twice
      if (app.status === 'APPROVED') {
        return {
          alreadyApproved: true,
          id: app.id,
          referenceNo: app.referenceNo,
          status: app.status,
          customerId: app.customerId,
          userId: app.userId,
        };
      }

      if (app.status === 'DENIED') {
        throw new BadRequestException('Cannot approve an application that has already been denied.');
      }

      const email = app.email.toLowerCase();

      // 1. Check if a non-CUSTOMER ERP user already owns this email
      const existingUser = await tx.user.findUnique({ where: { email } });
      if (existingUser && (existingUser.role as string) !== 'CUSTOMER') {
        throw new ConflictException('An internal ERP staff user already uses this email.');
      }

      // 2. Find or create existing Customer record
      let customer = await tx.customer.findFirst({
        where: {
          isActive: true,
          OR: [
            { email: { equals: email, mode: 'insensitive' } },
            { phone: app.phone },
            ...(app.tinNumber ? [{ tinNumber: app.tinNumber }] : []),
          ],
        },
      });

      if (customer) {
        customer = await tx.customer.update({
          where: { id: customer.id },
          data: {
            portalIsActive: true,
            email: customer.email ?? email,
            contactPerson: customer.contactPerson ?? app.contactName,
            ...(customer.salesRepresentativeId === null && app.salesRepresentativeId
              ? { salesRepresentativeId: app.salesRepresentativeId }
              : {}),
          },
        });
      } else {
        const lastCustomer = await tx.customer.findFirst({
          orderBy: { createdAt: 'desc' },
          select: { customerId: true },
        });
        let nextNum = 1;
        if (lastCustomer?.customerId) {
          const match = lastCustomer.customerId.match(/\d+/);
          if (match) nextNum = parseInt(match[0], 10) + 1;
        }
        let customerNo = `CUST-${String(nextNum).padStart(3, '0')}`;
        while (await tx.customer.findUnique({ where: { customerId: customerNo } })) {
          nextNum++;
          customerNo = `CUST-${String(nextNum).padStart(3, '0')}`;
        }

        customer = await tx.customer.create({
          data: {
            customerId: customerNo,
            name: app.businessName,
            businessType: app.businessType,
            tinNumber: app.tinNumber,
            address: app.address,
            city: app.city,
            contactPerson: app.contactName,
            email,
            phone: app.phone,
            creditLimit: 0,
            paymentTermsDays: 30,
            creditStatus: 'GOOD_STANDING',
            isActive: true,
            portalIsActive: true,
            salesRepresentativeId: app.salesRepresentativeId ?? null,
            notes: app.message ? `Self-registered (${app.referenceNo}): ${app.message}` : `Self-registered (${app.referenceNo})`,
          },
        });
      }

      // 3. Create or activate CUSTOMER User account
      let user = existingUser;
      if (user) {
        user = await tx.user.update({
          where: { id: user.id },
          data: {
            name: app.contactName,
            phone: app.phone,
            passwordHash: app.passwordHash,
            status: 'ACTIVE',
            portal_customer_id: customer.id,
          },
        });
      } else {
        const portalCount = await tx.user.count({ where: { role: 'CUSTOMER' } });
        let nextEmp = portalCount + 1;
        let employeeId = `PORTAL-${String(nextEmp).padStart(3, '0')}`;
        while (await tx.user.findUnique({ where: { employeeId } })) {
          nextEmp++;
          employeeId = `PORTAL-${String(nextEmp).padStart(3, '0')}`;
        }

        user = await tx.user.create({
          data: {
            employeeId,
            name: app.contactName,
            email,
            phone: app.phone,
            role: 'CUSTOMER',
            status: 'ACTIVE',
            department: 'Customer Portal',
            passwordHash: app.passwordHash,
            portal_customer_id: customer.id,
          },
        });
      }

      // 4. Update application status
      const updated = await tx.customerRegistrationApplication.update({
        where: { id },
        data: {
          status: 'APPROVED',
          reviewedAt: new Date(),
          reviewedById: managerUserId,
          reviewNotes: dto.notes ?? null,
          customerId: customer.id,
          userId: user.id,
        },
        select: {
          id: true,
          referenceNo: true,
          status: true,
          reviewedAt: true,
          customerId: true,
          userId: true,
        },
      });

      // 5. Audit log
      await tx.auditLog.create({
        data: {
          userId: managerUserId,
          action: 'APPROVE',
          entityType: 'CUSTOMER_REGISTRATION',
          entityId: app.id,
          entityNo: app.referenceNo,
          notes: `Approved customer registration for ${app.businessName} -> Customer ${customer.customerId}`,
        },
      });

      return updated;
    }, { maxWait: 10000, timeout: 15000 });
  }

  async denyApplication(id: string, managerUserId: string, dto: ReviewRegistrationDto) {
    return this.prisma.$transaction(async (tx) => {
      const app = await tx.customerRegistrationApplication.findUnique({
        where: { id },
      });
      if (!app) {
        throw new NotFoundException('Registration application not found.');
      }

      if (app.status === 'DENIED') {
        return {
          alreadyDenied: true,
          id: app.id,
          referenceNo: app.referenceNo,
          status: app.status,
        };
      }

      if (app.status === 'APPROVED') {
        throw new BadRequestException('Cannot deny an application that has already been approved.');
      }

      // Ensure any linked user stays inactive & sessions revoked
      if (app.userId) {
        await tx.user.update({
          where: { id: app.userId },
          data: { status: 'INACTIVE' },
        });
        await tx.session.updateMany({
          where: { userId: app.userId },
          data: { isRevoked: true },
        });
      }

      const updated = await tx.customerRegistrationApplication.update({
        where: { id },
        data: {
          status: 'DENIED',
          reviewedAt: new Date(),
          reviewedById: managerUserId,
          reviewNotes: dto.notes ?? null,
        },
        select: {
          id: true,
          referenceNo: true,
          status: true,
          reviewedAt: true,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: managerUserId,
          action: 'REJECT',
          entityType: 'CUSTOMER_REGISTRATION',
          entityId: app.id,
          entityNo: app.referenceNo,
          notes: `Denied customer registration for ${app.businessName}`,
        },
      });

      return updated;
    }, { maxWait: 10000, timeout: 15000 });
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private async generateReferenceNo(): Promise<string> {
    const year = new Date().getFullYear();
    const count = await this.prisma.customerRegistrationApplication.count();
    let seq = count + 1;
    let ref = `REG-${year}-${String(seq).padStart(4, '0')}`;
    while (await this.prisma.customerRegistrationApplication.findUnique({ where: { referenceNo: ref } })) {
      seq++;
      ref = `REG-${year}-${String(seq).padStart(4, '0')}`;
    }
    return ref;
  }
}
