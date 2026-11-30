import { RoastLevel } from '@prisma/client';
export declare class OrderLineItemDto {
    productForm: 'WHOLE_BEAN' | 'GROUND';
    originId: string;
    roastLevel: RoastLevel;
    packageSizeId: string;
    packagingMaterialId?: string;
    quantity: number;
    unitPrice: number;
    weightKg?: number;
}
export declare class CreateOrderDto {
    customerId: string;
    branchId?: string;
    deliveryDate?: string;
    deliveryAddress?: string;
    customerInstructions?: string;
    paymentTerms?: string;
    notes?: string;
    submitForApproval?: boolean;
    isUrgent?: boolean;
    lineItems: OrderLineItemDto[];
}
