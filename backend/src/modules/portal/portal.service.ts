import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Optional,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PortalLoginDto } from './dto/portal-login.dto';
import { PortalChangePasswordDto } from './dto/portal-change-password.dto';
import { PortalCreateOrderDto } from './dto/portal-create-order.dto';
import { PortalSubmitFeedbackDto } from './dto/portal-submit-feedback.dto';
import { NotificationsService } from '../notifications/notifications.service';

export const URGENT_ORDER_MAX_KG = 20;

@Injectable()
export class PortalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  // ─── Auth ────────────────────────────────────────────────────────────────

  async login(dto: PortalLoginDto, ipAddress?: string, userAgent?: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
      include: { portal_customer: true },
    });

    if (!user || (user.role as string) !== 'CUSTOMER') {
      throw new UnauthorizedException('Invalid credentials.');
    }

    if (user.status !== 'ACTIVE') {
      throw new ForbiddenException('Account is inactive. Contact Flavor ERP support.');
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const mins = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      throw new ForbiddenException(`Account locked. Try again in ${mins} minute(s).`);
    }

    if (!user.portal_customer || !user.portal_customer.portalIsActive) {
      throw new ForbiddenException('Portal access is not enabled for this account.');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      const attempts = user.failedLoginAttempts + 1;
      const shouldLock = attempts >= 5;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: attempts,
          lockedUntil: shouldLock ? new Date(Date.now() + 30 * 60 * 1000) : null,
        },
      });
      throw new UnauthorizedException('Invalid credentials.');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
    });

    const accessToken = this.jwtService.sign(
      { sub: user.id, role: 'CUSTOMER' },
      {
        secret: this.config.get<string>('JWT_SECRET'),
        expiresIn: this.config.get<string>('JWT_EXPIRES_IN', '15m') as any,
      },
    );
    const refreshToken = this.jwtService.sign(
      { sub: user.id },
      {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
        expiresIn: '7d' as any,
      },
    );
    const hashedRefresh = await bcrypt.hash(refreshToken, 10);

    await this.prisma.session.create({
      data: {
        userId: user.id,
        refreshToken: hashedRefresh,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        ipAddress,
        userAgent,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'LOGIN',
        entityType: 'USER',
        entityId: user.id,
        ipAddress,
        userAgent,
        notes: 'Portal login',
      },
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        customerId: user.portal_customer_id,
        customerName: user.portal_customer?.name,
      },
    };
  }

  async logout(userId: string, refreshToken: string) {
    const sessions = await this.prisma.session.findMany({
      where: { userId, isRevoked: false },
    });
    for (const s of sessions) {
      if (await bcrypt.compare(refreshToken, s.refreshToken)) {
        await this.prisma.session.update({ where: { id: s.id }, data: { isRevoked: true } });
        break;
      }
    }
    await this.prisma.auditLog.create({
      data: { userId, action: 'LOGOUT', entityType: 'USER', entityId: userId, notes: 'Portal logout' },
    });
  }

  async refreshToken(token: string) {
    let payload: { sub: string };
    try {
      payload = this.jwtService.verify(token, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    const sessions = await this.prisma.session.findMany({
      where: { userId: payload.sub, isRevoked: false },
    });

    let valid = false;
    for (const s of sessions) {
      if ((await bcrypt.compare(token, s.refreshToken)) && s.expiresAt > new Date()) {
        valid = true;
        break;
      }
    }
    if (!valid) throw new UnauthorizedException('Session expired. Please log in again.');

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.status !== 'ACTIVE') throw new UnauthorizedException('User inactive.');

    const accessToken = this.jwtService.sign(
      { sub: user.id, role: user.role },
      {
        secret: this.config.get<string>('JWT_SECRET'),
        expiresIn: this.config.get<string>('JWT_EXPIRES_IN', '15m') as any,
      },
    );
    return { accessToken };
  }

  // ─── Profile ─────────────────────────────────────────────────────────────

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true, name: true, email: true, phone: true,
        role: true, status: true, lastLoginAt: true, createdAt: true,
        portal_customer_id: true,
        portal_customer: {
          select: {
            id: true, customerId: true, name: true, businessType: true,
            email: true, phone: true, address: true, city: true,
            paymentTermsDays: true, creditLimit: true, creditStatus: true,
            customer_branches: {
              where: { isActive: true },
              select: { id: true, branchName: true, address: true, phone: true, contactPerson: true, isMain: true },
            },
          },
        },
      },
    });
    if (!user) throw new NotFoundException('User not found.');
    return user;
  }

  async changePassword(userId: string, dto: PortalChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found.');

    const valid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!valid) throw new BadRequestException('Current password is incorrect.');
    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException('New password must differ from current.');
    }

    const hash = await bcrypt.hash(dto.newPassword, 12);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash: hash } });

    await this.prisma.session.updateMany({ where: { userId }, data: { isRevoked: true } });

    await this.prisma.auditLog.create({
      data: { userId, action: 'UPDATE', entityType: 'USER', entityId: userId, notes: 'Portal password changed' },
    });
  }

  // ─── Catalog ─────────────────────────────────────────────────────────────

  private resolvePackagingMaterialId(
    packagingTier: string | null | undefined,
    packingMaterials: Array<{ id: string; name: string }>,
  ): string | null {
    if (!packagingTier) return null;
    const matched =
      packagingTier === 'TRANSPARENT'
        ? packingMaterials.find((m) => m.name.toLowerCase().includes('transparent'))
        : packingMaterials.find((m) => !m.name.toLowerCase().includes('transparent'));
    return matched?.id ?? null;
  }

  async getCatalog() {
    const [origins, sellableLots, packingMaterials] = await Promise.all([
      this.prisma.coffeeOrigin.findMany({
        where: { isPortalVisible: true, isActive: true },
        select: {
          id: true,
          name: true,
          portalDisplayName: true,
          region: true,
          description: true,
          portal_price_lists: {
            where: { isActive: true, effectiveTo: null, pricePerKg: { gt: 0 } },
            select: {
              id: true,
              productCategory: true,
              roastLevel: true,
              productForm: true,
              packagingTier: true,
              pricePerKg: true,
            },
            orderBy: [{ productCategory: 'asc' }, { roastLevel: 'asc' }],
          },
        },
        orderBy: { portalDisplayName: 'asc' },
      }),
      this.prisma.inventoryLot.findMany({
        where: {
          isActive: true,
          availableWeightKg: { gt: 0 },
          type: { in: ['GREEN', 'PACKED'] },
          OR: [{ receivingRecordId: null }, { receiving_records: { status: 'ACCEPTED' } }],
        },
        select: {
          originId: true,
          type: true,
          roastLevel: true,
          productForm: true,
          packagingMaterialId: true,
          availableWeightKg: true,
        },
      }),
      this.prisma.packingMaterial.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
      }),
    ]);

    const catalog = [];
    for (const o of origins) {
      const originLots = sellableLots.filter((l) => l.originId === o.id);
      const availableGreenKg = originLots
        .filter((l) => l.type === 'GREEN')
        .reduce((s, l) => s + l.availableWeightKg, 0);

      const sellablePrices = [];
      for (const p of o.portal_price_lists) {
        if (p.pricePerKg <= 0) continue;

        if (p.productCategory === 'RAW') {
          if (availableGreenKg >= 1) {
            sellablePrices.push({
              id: p.id,
              productCategory: p.productCategory,
              roastLevel: null,
              productForm: null,
              packagingTier: null,
              pricePerKg: p.pricePerKg,
              available: true,
            });
          }
          continue;
        }

        // ROASTED coffee is always sellable when active, visible, and priced;
        // finished PACKED stock determines fulfillment mode (IN_STOCK vs PRODUCTION_REQUIRED).
        const targetMatId = this.resolvePackagingMaterialId(p.packagingTier, packingMaterials);
        const matchingPackedKg = originLots
          .filter(
            (l) =>
              l.type === 'PACKED' &&
              l.roastLevel === p.roastLevel &&
              l.productForm === p.productForm &&
              (!l.packagingMaterialId || !targetMatId || l.packagingMaterialId === targetMatId),
          )
          .reduce((s, l) => s + l.availableWeightKg, 0);

        sellablePrices.push({
          id: p.id,
          productCategory: p.productCategory,
          roastLevel: p.roastLevel,
          productForm: p.productForm,
          packagingTier: p.packagingTier,
          pricePerKg: p.pricePerKg,
          available: true,
          fulfillmentMode: matchingPackedKg >= 1 ? 'IN_STOCK' : 'PRODUCTION_REQUIRED',
          urgentEligibleMaxKg: URGENT_ORDER_MAX_KG,
        });
      }

      // Only expose origins that have at least one genuinely sellable, priced configuration
      // Never expose stock quantities or inventorySummary to customers
      if (sellablePrices.length > 0) {
        catalog.push({
          id: o.id,
          name: o.name,
          displayName: o.portalDisplayName ?? o.name,
          region: o.region,
          description: o.description,
          portal_price_lists: sellablePrices,
        });
      }
    }

    return catalog;
  }

  // ─── Orders ──────────────────────────────────────────────────────────────

  async getOrders(userId: string) {
    const { customerId } = await this.resolveCustomer(userId);

    return this.prisma.order.findMany({
      where: { customerId },
      select: {
        id: true, orderNo: true, status: true, fulfillmentType: true,
        isUrgent: true, priority: true, requiresProduction: true,
        subtotal: true, taxAmount: true, totalAmount: true, currency: true,
        paymentTerms: true, deliveryDate: true, deliveryAddress: true,
        createdAt: true, updatedAt: true,
        order_line_items: {
          select: {
            id: true, originId: true, roastLevel: true, productForm: true,
            quantity: true, weightKg: true, reservedFromStockKg: true,
            productionRequiredKg: true, producedQtyKg: true,
            unitPrice: true, lineTotal: true,
            coffee_origins: { select: { name: true, portalDisplayName: true } },
          },
        },
        roasting_jobs: { select: { id: true, jobNo: true, status: true, targetWeightKg: true } },
        packing_jobs: { select: { id: true, jobNo: true, status: true, totalWeightKg: true } },
        order_feedback: { select: { id: true, rating: true, comment: true, submittedAt: true } },
        delivery_records: { select: { status: true, scheduledDate: true, deliveredAt: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getOrder(userId: string, orderId: string) {
    const { customerId } = await this.resolveCustomer(userId);

    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customerId },
      include: {
        order_line_items: {
          include: { coffee_origins: { select: { name: true, portalDisplayName: true } } },
        },
        roasting_jobs: {
          where: { status: { not: 'CANCELLED' } },
          select: { id: true, jobNo: true, status: true, targetWeightKg: true, roastLevel: true },
        },
        packing_jobs: {
          where: { status: { not: 'CANCELLED' } },
          select: { id: true, jobNo: true, status: true, totalWeightKg: true, actualQuantity: true },
        },
        order_feedback: true,
        delivery_records: {
          include: {
            users_delivery_records_driverIdTousers: { select: { id: true, name: true, phone: true } },
          },
        },
        fulfillment: {
          select: {
            id: true,
            fulfillmentNo: true,
            pathType: true,
            status: true,
            orderedQtyKg: true,
            netWeightKg: true,
            bagCount: true,
            preparedAt: true,
            approvedAt: true,
          },
        },
        payment_submissions: {
          orderBy: { createdAt: 'desc' },
        },
        customer_receivables: {
          select: {
            id: true, invoiceNo: true, dueDate: true, totalAmount: true,
            paidAmount: true, balance: true, status: true,
          },
        },
      },
    });

    if (!order) throw new NotFoundException('Order not found.');
    return order;
  }

  async createOrder(userId: string, dto: PortalCreateOrderDto) {
    const { customerId, customer } = await this.resolveCustomer(userId);

    if (!dto.lines || dto.lines.length === 0) {
      throw new BadRequestException('Order must contain at least one line item.');
    }

    // Use 1kg package as the standard unit for portal orders
    const basePackage = await this.prisma.packageSize.findFirst({
      where: { name: '1kg', isActive: true },
    });
    if (!basePackage) {
      throw new BadRequestException('Default package size not configured. Contact support.');
    }

    const packingMaterials = await this.prisma.packingMaterial.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
    });

    const UNAVAILABLE_MSG =
      "Some of your selected coffees are no longer available in the requested quantity. We've refreshed availability. Please review your order before continuing.";

    const order = await this.prisma.$transaction(
      async (tx) => {
        const lineData: Array<{
          originId: string;
          roastLevel: string;
          productForm: string;
          packageSizeId: string;
          packagingMaterialId: string | null;
          quantity: number;
          weightKg: number;
          unitPrice: number;
          lineTotal: number;
          isRaw: boolean;
        }> = [];

        for (const line of dto.lines) {
          const origin = await tx.coffeeOrigin.findFirst({
            where: { id: line.originId, isPortalVisible: true, isActive: true },
          });
          if (!origin) {
            throw new BadRequestException('Selected coffee origin is not available.');
          }

          if (line.productCategory === 'RAW') {
            if (line.roastLevel || line.productForm || line.packagingTier) {
              throw new BadRequestException(
                'Green coffee (RAW) orders must not include roast level, product form, or roasted packaging options.',
              );
            }
          } else if (line.productCategory === 'ROASTED') {
            if (!line.roastLevel || !line.productForm || !line.packagingTier) {
              throw new BadRequestException(
                'Roasted coffee orders require roastLevel, productForm, and packagingTier.',
              );
            }
          }

          const rawQty = Number(line.quantityKg);
          if (!Number.isFinite(rawQty) || !Number.isInteger(rawQty) || rawQty < 1) {
            throw new BadRequestException('Quantity (kg) must be a positive whole number.');
          }
          const qtyKg = rawQty;

          const price = await tx.portalPriceList.findFirst({
            where: {
              originId: line.originId,
              productCategory: line.productCategory,
              roastLevel: line.productCategory === 'RAW' ? null : (line.roastLevel ?? null),
              productForm: line.productCategory === 'RAW' ? null : (line.productForm ?? null),
              packagingTier: line.productCategory === 'RAW' ? null : (line.packagingTier ?? null),
              isActive: true,
              effectiveTo: null,
              pricePerKg: { gt: 0 },
            },
          });
          if (!price) {
            throw new BadRequestException(
              `The selected configuration for ${origin.portalDisplayName ?? origin.name} is not currently priced for sale.`,
            );
          }

          const packagingMaterialId =
            line.productCategory === 'ROASTED'
              ? this.resolvePackagingMaterialId(line.packagingTier, packingMaterials)
              : null;

          const lineTotal = Number((price.pricePerKg * qtyKg).toFixed(2));
          const roastLevel = line.productCategory === 'RAW' ? 'LIGHT' : line.roastLevel!;
          const productForm = line.productCategory === 'RAW' ? 'RAW' : line.productForm!;

          lineData.push({
            originId: line.originId,
            roastLevel,
            productForm,
            packageSizeId: basePackage.id,
            packagingMaterialId,
            quantity: qtyKg,
            weightKg: qtyKg,
            unitPrice: price.pricePerKg,
            lineTotal,
            isRaw: line.productCategory === 'RAW',
          });
        }

        const roastedTotalKg = Number(
          lineData
            .filter((l) => !l.isRaw)
            .reduce((sum, l) => sum + l.weightKg, 0)
            .toFixed(2),
        );
        const isUrgent = Boolean(dto.isUrgent);
        if (isUrgent) {
          if (roastedTotalKg <= 0) {
            throw new BadRequestException('Urgent ordering is only eligible for roasted coffee orders.');
          }
          if (roastedTotalKg > URGENT_ORDER_MAX_KG) {
            throw new BadRequestException(
              `Urgent orders are limited to ${URGENT_ORDER_MAX_KG} kg of roasted coffee total (you requested ${roastedTotalKg} kg). Please submit as a standard order.`,
            );
          }
        }

        const subtotal = Number(lineData.reduce((sum, l) => sum + l.lineTotal, 0).toFixed(2));
        const taxAmount = Number((subtotal * 0.15).toFixed(2));
        const totalAmount = Number((subtotal + taxAmount).toFixed(2));

        // Collision-free ERP order number: ORD-YYYY-XXXX
        const currentYear = new Date().getFullYear();
        const lastOrder = await tx.order.findFirst({
          where: { orderNo: { startsWith: `ORD-${currentYear}-` } },
          orderBy: { createdAt: 'desc' },
          select: { orderNo: true },
        });
        let nextNum = 1;
        if (lastOrder?.orderNo) {
          const parts = lastOrder.orderNo.split('-');
          const lastSeq = parseInt(parts[parts.length - 1], 10);
          if (!isNaN(lastSeq)) nextNum = lastSeq + 1;
        }
        let orderNo = `ORD-${currentYear}-${String(nextNum).padStart(4, '0')}`;
        while (await tx.order.findUnique({ where: { orderNo } })) {
          nextNum++;
          orderNo = `ORD-${currentYear}-${String(nextNum).padStart(4, '0')}`;
        }

        const createdOrder = await tx.order.create({
          data: {
            orderNo,
            customerId,
            createdById: userId,
            status: 'PENDING_APPROVAL',
            fulfillmentType: dto.fulfillmentType ?? 'DELIVERY',
            isUrgent,
            priority: isUrgent ? 'URGENT' : 'NORMAL',
            requiresProduction: false,
            subtotal,
            taxAmount,
            totalAmount,
            currency: 'ETB',
            paymentTerms: `NET_${customer.paymentTermsDays}`,
            deliveryAddress:
              dto.fulfillmentType === 'PICKUP'
                ? 'Customer Pickup'
                : dto.deliveryAddress || customer.address || undefined,
            customerInstructions: dto.customerInstructions,
            branchId: dto.branchId,
            order_line_items: {
              create: lineData.map((l) => ({
                originId: l.originId,
                roastLevel: l.roastLevel as any,
                productForm: l.productForm,
                packageSizeId: l.packageSizeId,
                packagingMaterialId: l.packagingMaterialId,
                quantity: l.quantity,
                weightKg: l.weightKg,
                unitPrice: l.unitPrice,
                lineTotal: l.lineTotal,
              })),
            },
          },
          include: { order_line_items: true },
        });

        let orderRequiresProduction = false;
        let totalReservedKg = 0;
        let totalProductionRequiredKg = 0;

        // Authoritative inventory & production-demand allocation:
        // - RAW: strictly requires GREEN inventory (throws ConflictException if insufficient)
        // - ROASTED: reserves up to available PACKED stock; any remaining demand is recorded as productionRequiredKg
        for (let i = 0; i < lineData.length; i++) {
          const l = lineData[i];
          const createdLine = createdOrder.order_line_items[i];

          const lots = await tx.inventoryLot.findMany({
            where: l.isRaw
              ? {
                  type: 'GREEN',
                  originId: l.originId,
                  isActive: true,
                  availableWeightKg: { gt: 0 },
                  OR: [{ receivingRecordId: null }, { receiving_records: { status: 'ACCEPTED' } }],
                }
              : {
                  type: 'PACKED',
                  originId: l.originId,
                  roastLevel: l.roastLevel as any,
                  productForm: l.productForm,
                  isActive: true,
                  availableWeightKg: { gt: 0 },
                  OR: [{ receivingRecordId: null }, { receiving_records: { status: 'ACCEPTED' } }],
                },
            orderBy: { createdAt: 'asc' },
          });

          const eligibleLots = l.isRaw
            ? lots
            : lots.filter(
                (lot) =>
                  !lot.packagingMaterialId ||
                  !l.packagingMaterialId ||
                  lot.packagingMaterialId === l.packagingMaterialId,
              );

          const totalAvailKg = eligibleLots.reduce((s, lot) => s + lot.availableWeightKg, 0);
          if (l.isRaw && totalAvailKg + 0.0001 < l.weightKg) {
            throw new ConflictException(UNAVAILABLE_MSG);
          }

          let remainingKg = l.weightKg;
          for (const lot of eligibleLots) {
            if (remainingKg <= 0.0001) break;
            const reserveKg = Math.min(lot.availableWeightKg, remainingKg);

            const updatedLot = await tx.inventoryLot.updateMany({
              where: {
                id: lot.id,
                availableWeightKg: { gte: reserveKg },
              },
              data: {
                availableWeightKg: { decrement: reserveKg },
                reservedWeightKg: { increment: reserveKg },
              },
            });

            if (updatedLot.count === 0) {
              throw new ConflictException(UNAVAILABLE_MSG);
            }

            await tx.inventoryReservation.create({
              data: {
                lotId: lot.id,
                orderId: createdOrder.id,
                quantityKg: reserveKg,
                packageCount: Math.round(reserveKg),
                status: 'ACTIVE',
              },
            });

            remainingKg -= reserveKg;
          }

          if (l.isRaw && remainingKg > 0.01) {
            throw new ConflictException(UNAVAILABLE_MSG);
          }

          const reservedFromStockKg = Number(Math.max(0, l.weightKg - remainingKg).toFixed(2));
          const productionRequiredKg = !l.isRaw && remainingKg > 0.05 ? Number(remainingKg.toFixed(2)) : 0;

          if (productionRequiredKg > 0) {
            orderRequiresProduction = true;
          }
          totalReservedKg = Number((totalReservedKg + reservedFromStockKg).toFixed(2));
          totalProductionRequiredKg = Number((totalProductionRequiredKg + productionRequiredKg).toFixed(2));

          if (createdLine) {
            await tx.orderLineItem.update({
              where: { id: createdLine.id },
              data: { reservedFromStockKg, productionRequiredKg },
            });
          }
        }

        const finalizedOrder = await tx.order.update({
          where: { id: createdOrder.id },
          data: { requiresProduction: orderRequiresProduction },
          include: { order_line_items: true },
        });

        await tx.auditLog.create({
          data: {
            userId,
            action: 'CREATE',
            entityType: 'ORDER',
            entityId: createdOrder.id,
            entityNo: orderNo,
            notes: `Portal order submitted (${isUrgent ? 'URGENT' : 'NORMAL'}). Stock reserved: ${totalReservedKg} kg, Production demand: ${totalProductionRequiredKg} kg (PENDING_APPROVAL)`,
          },
        });

        return { finalizedOrder, totalReservedKg, totalProductionRequiredKg };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 15000,
        timeout: 30000,
      },
    );

    const createdOrder = order.finalizedOrder;
    const orderNo = createdOrder.orderNo;
    const totalAmount = createdOrder.totalAmount;
    const demandSummary =
      order.totalProductionRequiredKg > 0 && order.totalReservedKg > 0
        ? `Partial stock (${order.totalReservedKg} kg reserved) + ${order.totalProductionRequiredKg} kg requires roasting.`
        : order.totalProductionRequiredKg > 0
          ? `Fresh production required (${order.totalProductionRequiredKg} kg roasting demand).`
          : `Fulfilled from existing stock (${order.totalReservedKg} kg reserved).`;

    if (this.notificationsService) {
      await this.notificationsService.notifyManagersActionRequired({
        type: 'ORDER',
        priority: createdOrder.isUrgent ? 'CRITICAL' : 'HIGH',
        category: 'ORDERS',
        dedupeKey: `order-approval-${createdOrder.id}`,
        title: createdOrder.isUrgent
          ? `URGENT Order Approval Required — ${orderNo}`
          : `Order Approval Required — ${orderNo}`,
        message: `${customer.name} submitted ${createdOrder.isUrgent ? 'URGENT ' : ''}order ${orderNo} (ETB ${totalAmount.toLocaleString()}). ${demandSummary}`,
        entityType: 'Order',
        entityId: createdOrder.id,
      });

      await this.notificationsService.notifyRolesIdempotent({
        roles: [UserRole.SALES_REP],
        type: 'ORDER',
        priority: createdOrder.isUrgent ? 'HIGH' : 'MEDIUM',
        actionRequired: false,
        category: 'ORDERS',
        dedupeKey: `sales-new-order-${createdOrder.id}`,
        title: createdOrder.isUrgent
          ? `URGENT Customer Order Received — ${orderNo}`
          : `New Customer Order Received — ${orderNo}`,
        message: `${customer.name} placed order ${orderNo} (ETB ${totalAmount.toLocaleString()}). ${demandSummary}`,
        entityType: 'Order',
        entityId: createdOrder.id,
      });

      if (typeof (this.notificationsService as any).notifyCustomerByCustomerId === 'function') {
        await this.notificationsService.notifyCustomerByCustomerId({
          customerId,
          type: 'ORDER',
          priority: 'MEDIUM',
          actionRequired: false,
          category: 'ORDERS',
          dedupeKey: `cust-order-submitted-${createdOrder.id}`,
          title: `Order Received — ${orderNo}`,
          message: `We received your ${createdOrder.isUrgent ? 'urgent ' : ''}order ${orderNo} (ETB ${totalAmount.toLocaleString()}). It is now pending management review and approval.`,
          entityType: 'Order',
          entityId: createdOrder.id,
        });
      }
    } else {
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
            type: 'ORDER',
            priority: createdOrder.isUrgent ? 'CRITICAL' : 'HIGH',
            actionRequired: true,
            category: 'ORDERS',
            title: createdOrder.isUrgent
              ? `URGENT Order Approval Required — ${orderNo}`
              : `Order Approval Required — ${orderNo}`,
            message: `${customer.name} submitted order ${orderNo} (ETB ${totalAmount.toLocaleString()}). ${demandSummary}`,
            entityType: 'Order',
            entityId: createdOrder.id,
          })),
        }).catch(() => {});
      }
    }

    return createdOrder;
  }

  // ─── Feedback ─────────────────────────────────────────────────────────────

  async submitFeedback(userId: string, orderId: string, dto: PortalSubmitFeedbackDto) {
    const { customerId } = await this.resolveCustomer(userId);

    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customerId },
    });
    if (!order) throw new NotFoundException('Order not found.');
    if ((order.status as string) !== 'FULFILLED') {
      throw new BadRequestException('Feedback can only be submitted for fulfilled orders.');
    }

    const existing = await this.prisma.orderFeedback.findUnique({ where: { orderId } });
    if (existing) throw new ConflictException('Feedback already submitted for this order.');

    return this.prisma.orderFeedback.create({
      data: { orderId, customerId, rating: dto.rating, comment: dto.comment },
    });
  }

  // ─── Invoices ─────────────────────────────────────────────────────────────

  async getInvoices(userId: string) {
    const { customerId } = await this.resolveCustomer(userId);

    return this.prisma.customerReceivable.findMany({
      where: { customerId },
      select: {
        id: true, orderId: true, invoiceNo: true, invoiceDate: true, dueDate: true,
        totalAmount: true, paidAmount: true, balance: true, status: true,
        orders: { select: { id: true, orderNo: true, status: true, createdAt: true } },
      },
      orderBy: { invoiceDate: 'desc' },
    });
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private async resolveCustomer(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, portal_customer_id: true, portal_customer: true },
    });

    if (!user || !user.portal_customer_id || !user.portal_customer) {
      throw new ForbiddenException('No customer account linked to this portal user.');
    }

    return { customerId: user.portal_customer_id, customer: user.portal_customer };
  }
}
