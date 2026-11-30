export declare class CreateExpenseDto {
    categoryId: string;
    description: string;
    amount: number;
    expenseDate: string;
    currency?: string;
    paymentMethod?: string;
    bankAccountId?: string;
    bankTxRef?: string;
    receiptUrl?: string;
    notes?: string;
}
