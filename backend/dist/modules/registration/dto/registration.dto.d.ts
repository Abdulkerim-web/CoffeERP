export declare const ALLOWED_BUSINESS_TYPES: readonly ["CAFE", "RESTAURANT", "HOTEL", "DISTRIBUTOR", "RETAILER", "OTHER"];
export declare class CreateCustomerRegistrationDto {
    businessName: string;
    businessType: string;
    tinNumber?: string;
    address: string;
    city: string;
    contactName: string;
    email: string;
    phone: string;
    alternatePhone?: string;
    password: string;
    confirmPassword: string;
    message?: string;
    salesRepCode?: string;
}
export declare class ReviewRegistrationDto {
    notes?: string;
}
