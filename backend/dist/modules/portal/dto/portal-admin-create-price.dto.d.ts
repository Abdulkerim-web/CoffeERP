export declare class PortalAdminCreatePriceDto {
    originId: string;
    productCategory: string;
    roastLevel?: string;
    productForm?: string;
    packagingTier?: string;
    pricePerKg: number;
    isActive?: boolean;
    effectiveFrom?: string;
}
export declare class PortalAdminUpdatePriceDto {
    pricePerKg?: number;
    isActive?: boolean;
    effectiveFrom?: string;
}
export declare class PortalAdminCreateUserDto {
    email: string;
    name: string;
    phone?: string;
    password: string;
}
export declare class PortalAdminToggleAccessDto {
    portalIsActive: boolean;
}
