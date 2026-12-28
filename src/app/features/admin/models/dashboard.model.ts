import type { OrderStatus, AdminOrderListItem } from '@features/orders/models/order.model';

import type {
  StockMovementType,
  StockAdjustmentReason,
} from '@features/products/models/product.model';

// Dashboard Summary
export interface DashboardSummary {
  totalOrders: number;
  totalRevenueInPaise: number;
  totalProducts: number;
  totalCustomers: number;
  paidOrders: number;
  pendingCollectionInPaise: number;
  deliveredOrders: number;
  cancelledOrders: number;
}

// Order Status Distribution
export interface DashboardOrderStatus {
  status: OrderStatus;
  count: number;
}

// Daily Revenue
export interface DashboardDailyRevenue {
  date: string;
  revenueInPaise: number;
  orderCount: number;
}

// Inventory Summary
export interface DashboardInventorySummary {
  activeProducts: number;
  totalStockQuantity: number;
  inStockProducts: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  alertCount: number;
}

// Inventory Alert Status
export type DashboardStockStatus = 'LOW_STOCK' | 'OUT_OF_STOCK';

// Inventory Alert
export interface DashboardStockAlert {
  productId: string;
  title: string;
  category: string;
  productImage: string;
  stockQuantity: number;
  stockStatus: DashboardStockStatus;
}

// Recent Stock Movement
export interface DashboardStockMovement {
  ledgerId: string;
  productId: string;
  productTitle: string;
  movementType: StockMovementType;
  quantityChange: number;
  stockBefore: number;
  stockAfter: number;
  referenceId: string;
  performedBy: string;
  reason?: StockAdjustmentReason | null;
  createdAt: string;
}

// Inventory Analytics
export interface DashboardInventoryAnalytics {
  lowStockThreshold: number;
  summary: DashboardInventorySummary;
  alerts: DashboardStockAlert[];
  recentMovements: DashboardStockMovement[];
}

// Complete Dashboard Analytics
export interface DashboardAnalytics {
  summary: DashboardSummary;
  ordersByStatus: DashboardOrderStatus[];
  dailyRevenue: DashboardDailyRevenue[];
  recentOrders: AdminOrderListItem[];
  inventory: DashboardInventoryAnalytics;
}

// API Response
export interface DashboardResponse {
  success: boolean;
  message?: string;
  dashboard?: DashboardAnalytics;
}
