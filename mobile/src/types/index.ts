export type PortalRole = 'CUSTOMER' | 'SUPPLIER' | 'DELIVERY_DRIVER';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  status?: string;
  employeeId?: string;
  department?: string;
  phone?: string;
  avatarColor?: string;
  lastLoginAt?: string;
  customerId?: string;
  customerName?: string;
}

export interface CustomerBranch {
  id: string;
  branchName: string;
  address: string;
  phone?: string | null;
  contactPerson?: string | null;
  isMain: boolean;
}

export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: string;
  status: string;
  lastLoginAt?: string | null;
  portal_customer?: {
    id: string;
    customerId: string;
    name: string;
    businessType?: string | null;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    city?: string | null;
    paymentTermsDays: number;
    creditLimit?: number | null;
    creditStatus: string;
    customer_branches?: CustomerBranch[];
  } | null;
}

export interface PriceEntry {
  id: string;
  productCategory: 'RAW' | 'ROASTED';
  roastLevel: string | null;
  productForm: string | null;
  packagingTier: string | null;
  pricePerKg: number;
  available?: boolean;
  fulfillmentMode?: 'IN_STOCK' | 'PRODUCTION_REQUIRED';
  urgentEligibleMaxKg?: number;
}

export interface CatalogOrigin {
  id: string;
  name: string;
  displayName: string;
  region?: string | null;
  description?: string | null;
  portal_price_lists: PriceEntry[];
}

export interface CartLine {
  key: string;
  originId: string;
  originName: string;
  productCategory: 'RAW' | 'ROASTED';
  roastLevel?: string;
  productForm?: string;
  packagingTier?: string;
  quantityKg: number;
  unitPrice: number;
}

export interface PortalInvoice {
  id: string;
  invoiceNo: string;
  invoiceDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  balance: number;
  status: string;
  order?: { id?: string; orderNo?: string; status?: string; createdAt?: string };
  orders?: { id?: string; orderNo?: string; status?: string; createdAt?: string };
}

export interface PortalNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  priority?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  actionRequired?: boolean;
  category?: string;
  entityType?: string;
  entityId?: string;
  createdAt: string;
}

export interface PurchaseRequestItem {
  id: string;
  requestNo: string;
  quantityKg: number;
  estimatedPricePerKg: number;
  totalEstimated: number;
  supplierStatus: 'PENDING' | 'ACCEPTED' | 'COUNTERPROPOSED' | 'REJECTED' | string;
  qualityRequirements?: string | null;
  notes?: string | null;
  createdAt: string;
  responseDeadline?: string | null;
  coffee_origins?: { id?: string; name?: string; code?: string } | null;
  supplierProposedQuantityKg?: number | null;
  supplierProposedPricePerKg?: number | null;
  supplierProposedDeliveryDate?: string | null;
  supplierResponseNotes?: string | null;
}

export interface SupplierPayableRef {
  id?: string;
  payableNo?: string;
  totalAmount?: number;
  paidAmount?: number;
  balance?: number;
  status?: string;
  receiving_records?: { id?: string; grnNo?: string; acceptedWeightKg?: number } | null;
  purchase_orders?: { id?: string; orderNo?: string } | null;
}

export interface SupplierPaymentItem {
  id: string;
  paymentNo: string;
  paymentDate?: string | null;
  amount: number;
  method: string;
  reference?: string | null;
  status: string;
  disputeReason?: string | null;
  supplierConfirmedAt?: string | null;
  supplier_payables?: SupplierPayableRef | null;
  payables?: SupplierPayableRef | null;
}

export interface DriverDeliveryRecord {
  id: string;
  deliveryNo: string;
  status: string;
  handoverStatus: string;
  declaredWeightKg?: number | null;
  driverReceivedWeightKg?: number | null;
  deliveredQtyKg?: number | null;
  recipientName?: string | null;
  deliveryAddress?: string | null;
  customerAcceptanceStatus?: string | null;
  scheduledDate?: string | null;
  deliveredAt?: string | null;
  orders?: {
    id: string;
    orderNo: string;
    status: string;
    deliveryAddress?: string | null;
    customerInstructions?: string | null;
    customers?: {
      id: string;
      name: string;
      phone?: string | null;
      address?: string | null;
      city?: string | null;
    } | null;
    order_line_items?: Array<{
      id: string;
      coffee_origins?: { id: string; name: string; code?: string } | null;
    }>;
  } | null;
  fulfillment?: {
    storekeeper?: { id: string; name: string } | null;
  } | null;
}

