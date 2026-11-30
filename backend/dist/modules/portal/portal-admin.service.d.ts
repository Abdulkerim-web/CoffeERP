import { PrismaService } from '../../prisma/prisma.service';
import { PortalAdminCreatePriceDto, PortalAdminUpdatePriceDto, PortalAdminCreateUserDto, PortalAdminToggleAccessDto } from './dto/portal-admin-create-price.dto';
export declare class PortalAdminService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    listCustomersWithPortalStatus(search?: string): Promise<{
        portalUserCount: number;
        id: string;
        email: string | null;
        name: string;
        phone: string;
        customerId: string;
        businessType: string | null;
        city: string | null;
        portalIsActive: boolean;
        portal_users: {
            id: string;
            email: string;
            name: string;
            role: import(".prisma/client").$Enums.UserRole;
            status: import(".prisma/client").$Enums.UserStatus;
            lastLoginAt: Date | null;
        }[];
    }[]>;
    togglePortalAccess(customerId: string, dto: PortalAdminToggleAccessDto): Promise<{
        customerId: string;
        portalIsActive: boolean;
    }>;
    createPortalUser(customerId: string, dto: PortalAdminCreateUserDto): Promise<{
        id: string;
        employeeId: string;
        email: string;
        name: string;
        phone: string | null;
        role: import(".prisma/client").$Enums.UserRole;
        status: import(".prisma/client").$Enums.UserStatus;
        createdAt: Date;
        portal_customer_id: string | null;
    }>;
    listPortalUsers(customerId: string): Promise<{
        id: string;
        employeeId: string;
        email: string;
        name: string;
        phone: string | null;
        role: import(".prisma/client").$Enums.UserRole;
        status: import(".prisma/client").$Enums.UserStatus;
        lastLoginAt: Date | null;
        createdAt: Date;
    }[]>;
    resetPortalUserPassword(userId: string, newPassword: string): Promise<void>;
    deactivatePortalUser(userId: string): Promise<void>;
    listPrices(originId?: string): Promise<({
        coffee_origins: {
            id: string;
            name: string;
            region: string;
            isPortalVisible: boolean;
            portalDisplayName: string | null;
        };
    } & {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        isActive: boolean;
        originId: string;
        roastLevel: string | null;
        pricePerKg: number;
        productForm: string | null;
        productCategory: string;
        packagingTier: string | null;
        effectiveTo: Date | null;
        effectiveFrom: Date;
    })[]>;
    createPrice(dto: PortalAdminCreatePriceDto): Promise<{
        coffee_origins: {
            id: string;
            name: string;
            region: string;
            isPortalVisible: boolean;
            portalDisplayName: string | null;
        };
    } & {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        isActive: boolean;
        originId: string;
        roastLevel: string | null;
        pricePerKg: number;
        productForm: string | null;
        productCategory: string;
        packagingTier: string | null;
        effectiveTo: Date | null;
        effectiveFrom: Date;
    }>;
    updatePrice(id: string, dto: PortalAdminUpdatePriceDto): Promise<{
        coffee_origins: {
            id: string;
            name: string;
            region: string;
            isPortalVisible: boolean;
            portalDisplayName: string | null;
        };
    } & {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        isActive: boolean;
        originId: string;
        roastLevel: string | null;
        pricePerKg: number;
        productForm: string | null;
        productCategory: string;
        packagingTier: string | null;
        effectiveTo: Date | null;
        effectiveFrom: Date;
    }>;
    getPricingCoverage(): Promise<{
        originId: string;
        name: string;
        portalDisplayName: string | null;
        region: string;
        isPortalVisible: boolean;
        hasRawPrice: boolean;
        rawPricePerKg: number | null;
        roastedConfiguredCount: number;
        roastedTotalCombinations: number;
        missingRoasted: {
            roastLevel: string;
            productForm: string;
            packagingTier: string;
        }[];
    }[]>;
    deactivatePrice(id: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        isActive: boolean;
        originId: string;
        roastLevel: string | null;
        pricePerKg: number;
        productForm: string | null;
        productCategory: string;
        packagingTier: string | null;
        effectiveTo: Date | null;
        effectiveFrom: Date;
    }>;
    listOrigins(): Promise<{
        id: string;
        name: string;
        isActive: boolean;
        region: string;
        isPortalVisible: boolean;
        portalDisplayName: string | null;
        portal_price_lists: {
            id: string;
            roastLevel: string | null;
            pricePerKg: number;
            productCategory: string;
        }[];
    }[]>;
    toggleOriginVisibility(originId: string, isPortalVisible: boolean): Promise<{
        id: string;
        name: string;
        isPortalVisible: boolean;
        portalDisplayName: string | null;
    }>;
    updateOriginDisplayName(originId: string, portalDisplayName: string): Promise<{
        id: string;
        name: string;
        isPortalVisible: boolean;
        portalDisplayName: string | null;
    }>;
}
