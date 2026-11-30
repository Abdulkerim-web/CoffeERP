export declare class CreateSalesRepDto {
    fullName: string;
    phone: string;
    username: string;
    password: string;
    confirmPassword: string;
    additionalContact?: string;
    address?: string;
    notes?: string;
}
export declare class UpdateSalesRepDto {
    fullName?: string;
    phone?: string;
    additionalContact?: string | null;
    address?: string | null;
    notes?: string | null;
}
export declare class UpdateSalesRepStatusDto {
    status: 'ACTIVE' | 'INACTIVE';
    reason?: string;
}
export declare class CorrectCustomerAttributionDto {
    salesRepresentativeId?: string | null;
    reason: string;
}
