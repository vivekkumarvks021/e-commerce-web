export interface Product {
  productId: string;
  title: string;
  price: string;
  mrp?: string;
  description: string;
  category: string;
  productImage: string;
  stockQuantity: number;
  isActive: boolean;
}

export interface ProductListResponse {
  success: boolean;
  message?: string;
  products: Product[];
}

export interface ProductDetailsResponse {
  success: boolean;
  message?: string;
  product: Product[];
}

export interface ProductQueryParams {
  sort?: 'asc' | 'desc';
  limit?: number;
  status?: ProductStatusFilter;
}

export type ProductStatusFilter = 'active' | 'inactive' | 'all';

export type StockMovementType =
  'INITIAL_STOCK' | 'ADMIN_ADJUSTMENT' | 'ORDER_PLACED' | 'ORDER_CANCELLED';

export type StockAdjustmentReason = 'RESTOCK' | 'DAMAGED' | 'EXPIRED' | 'LOST' | 'CORRECTION';

export type StockAdjustmentType = 'INCREASE' | 'DECREASE';

export interface StockAdjustmentRequest {
  adjustmentRequestId: string;
  adjustment: number;
  reason: StockAdjustmentReason;
}

export interface StockAdjustmentResponse {
  success: boolean;
  message: string;

  product: {
    productId: string;
    stockQuantity: number;
  };

  alreadyApplied: boolean;
}

export interface StockLedgerEntry {
  ledgerId: string;
  productId: string;
  movementType: StockMovementType;
  quantityChange: number;
  stockBefore: number;
  stockAfter: number;
  referenceId: string;
  performedBy: string;
  reason?: StockAdjustmentReason;
  createdAt: string;
}

export interface StockHistoryQuery {
  page?: number;
  limit?: number;
  movementType?: StockMovementType;
}

export interface StockHistoryResponse {
  success: boolean;
  message: string;
  product: {
    productId: string;
    title: string;
    stockQuantity: number;
    isActive: boolean;
  };

  movements: StockLedgerEntry[];

  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface StockConflict {
  productId: string;
  title: string;
  requestedQuantity: number;
  availableQuantity: number;
}
