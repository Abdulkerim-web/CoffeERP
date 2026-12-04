export declare class InitializeChapaDto {
    orderId: string;
    amount?: number;
    returnUrl?: string;
}
export declare class ChapaTransactionsQueryDto {
    orderId?: string;
    status?: string;
    page?: number;
    limit?: number;
}
