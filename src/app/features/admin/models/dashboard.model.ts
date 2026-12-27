import type { OrderStatus, AdminOrderListItem } from '@features/orders/models/order.model';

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

export interface DashboardOrderStatus {
  status: OrderStatus;
  count: number;
}

export interface DashboardDailyRevenue {
  date: string;
  revenueInPaise: number;
  orderCount: number;
}

export interface DashboardAnalytics {
  summary: DashboardSummary;
  ordersByStatus: DashboardOrderStatus[];
  dailyRevenue: DashboardDailyRevenue[];
  recentOrders: AdminOrderListItem[];
}

export interface DashboardResponse {
  success: boolean;
  message?: string;
  dashboard?: DashboardAnalytics;
}
