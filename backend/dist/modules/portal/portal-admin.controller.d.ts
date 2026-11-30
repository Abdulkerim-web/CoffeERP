import { PortalAdminService } from './portal-admin.service';
import { PortalAdminCreatePriceDto, PortalAdminUpdatePriceDto, PortalAdminCreateUserDto, PortalAdminToggleAccessDto } from './dto/portal-admin-create-price.dto';
export declare class PortalAdminController {
    private readonly service;
    constructor(service: PortalAdminService);
    listCustomers(search?: string): Promise<{
        success: boolean;
        data: {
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
        }[];
        message: string;
    }>;
    togglePortalAccess(id: string, dto: PortalAdminToggleAccessDto): Promise<{
        success: boolean;
        data: {
            customerId: string;
            portalIsActive: boolean;
        };
        message: string;
    }>;
    listPortalUsers(id: string): Promise<{
        success: boolean;
        data: {
            id: string;
            employeeId: string;
            email: string;
            name: string;
            phone: string | null;
            role: import(".prisma/client").$Enums.UserRole;
            status: import(".prisma/client").$Enums.UserStatus;
            lastLoginAt: Date | null;
            createdAt: Date;
        }[];
        message: string;
    }>;
    createPortalUser(id: string, dto: PortalAdminCreateUserDto): Promise<{
        success: boolean;
        data: {
            id: string;
            employeeId: string;
            email: string;
            name: string;
            phone: string | null;
            role: import(".prisma/client").$Enums.UserRole;
            status: import(".prisma/client").$Enums.UserStatus;
            createdAt: Date;
            portal_customer_id: string | null;
        };
        message: string;
    }>;
    resetPortalUserPassword(id: string, newPassword: string): Promise<{
        success: boolean;
        data: null;
        message: string;
    }>;
    deactivatePortalUser(id: string): Promise<{
        success: boolean;
        data: null;
        message: string;
    }>;
    listOrigins(): Promise<{
        success: boolean;
        data: {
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
        }[];
        message: string;
    }>;
    toggleOriginVisibility(id: string, isPortalVisible: boolean): Promise<{
        success: boolean;
        data: {
            id: string;
            name: string;
            isPortalVisible: boolean;
            portalDisplayName: string | null;
        };
        message: string;
    }>;
    updateOriginDisplayName(id: string, portalDisplayName: string): Promise<{
        success: boolean;
        data: {
            id: string;
            name: string;
            isPortalVisible: boolean;
            portalDisplayName: string | null;
        };
        message: string;
    }>;
    listPrices(originId?: string): Promise<{
        success: boolean;
        data: ({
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
        })[];
        message: string;
    }>;
    getCoverage(): Promise<{
        success: boolean;
        data: {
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
        }[];
        message: string;
    }>;
    createPrice(dto: PortalAdminCreatePriceDto): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    updatePrice(id: string, dto: PortalAdminUpdatePriceDto): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
    deactivatePrice(id: string): Promise<{
        success: boolean;
        data: {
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
        };
        message: string;
    }>;
}
