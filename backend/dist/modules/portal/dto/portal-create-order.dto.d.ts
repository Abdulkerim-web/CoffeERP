export declare class PortalOrderLineDto {
    originId: string;
    productCategory: 'RAW' | 'ROASTED';
    roastLevel?: string;
    productForm?: string;
    packagingTier?: string;
    quantityKg: number;
}
export declare class PortalCreateOrderDto {
    lines: PortalOrderLineDto[];
    fulfillmentType?: 'DELIVERY' | 'PICKUP';
    deliveryAddress?: string;
    customerInstructions?: string;
    branchId?: string;
    isUrgent?: boolean;
}
