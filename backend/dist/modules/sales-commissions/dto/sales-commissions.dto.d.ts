export declare class CommissionAllocationItemDto {
    salesCommissionId: string;
    amount: number;
}
export declare class PayCommissionDto {
    salesRepresentativeId: string;
    totalAmount: number;
    paymentMethod: string;
    reference?: string;
    notes?: string;
    allocations?: CommissionAllocationItemDto[];
}
export declare class ReverseCommissionDto {
    reason: string;
}
