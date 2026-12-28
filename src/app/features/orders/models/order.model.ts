import type { AppliedCoupon } from '@features/coupons/models/coupon.model';

export interface ShippingAddress {
  fullName: string;
  mobile: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  pinCode: string;
  country: string;
}

export interface PlaceOrderRequest {
  checkoutRequestId: string;
  paymentMethod: 'COD';
  expectedProducts: {
    productId: string;
    quantity: number;
  }[];
  expectedTotalInPaise: number;
  shippingAddress: ShippingAddress;
  couponCode?: string;
}

export interface OrderItem {
  productId: string;
  title: string;
  productImage: string;
  quantity: number;
  unitPriceInPaise: number;
  totalInPaise: number;

  // Optional For Backward Compatibility With Existing Orders
  unitMrpInPaise?: number;
  mrpTotalInPaise?: number;
  productDiscountInPaise?: number;
}

export type OrderStatus =
  | 'PLACED'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export interface Order {
  orderId: string;
  items: OrderItem[];
  shippingAddress: ShippingAddress;
  subtotalInPaise: number;
  deliveryChargeInPaise: number;
  totalInPaise: number;

  // Order Pricing And Coupon Snapshot
  mrpSubtotalInPaise?: number;
  productDiscountInPaise?: number;
  couponDiscountInPaise?: number;
  totalSavingsInPaise?: number;
  coupon?: AppliedCoupon | null;
  status: OrderStatus;
  paymentMethod: 'COD';
  paymentStatus: 'PENDING' | 'PAID' | 'CANCELLED';
  createdAt: string;
  userId?: string;
  allowedNextStatuses?: OrderStatus[];
  statusHistory?: OrderStatusHistory[];
  shipment?: OrderShipment | null;
  canCancel?: boolean;
  paymentConfirmedAt?: string | null;
  paymentConfirmedBy?: string | null;
  canConfirmPayment?: boolean;
}

export interface OrderResponse {
  success: boolean;
  message?: string;
  order: Order;
}

export interface OrderPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface OrdersResponse {
  success: boolean;
  orders: Order[];
  pagination: OrderPagination;
  message?: string;
}

export interface AdminOrderListItem {
  orderId: string;
  userId: string;
  customerName?: string;
  status: OrderStatus;
  totalInPaise: number;
  paymentMethod: string;
  paymentStatus?: string;
  createdAt: string;
}

export interface AdminOrdersQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: OrderStatus | '';
}

export interface AdminOrdersResponse {
  success: boolean;
  orders: AdminOrderListItem[];
  pagination: OrderPagination;
  message: string;
}

export interface UpdateOrderStatusResponse {
  success: boolean;
  message: string;
  order: AdminOrderListItem;
}

export interface ShipmentDetailsRequest {
  courierName: string;
  trackingNumber: string;
  estimatedDeliveryDate: string;
}

export interface OrderShipment {
  courierName: string | null;
  trackingNumber: string | null;
  trackingUrl?: string | null;
  shippedAt: string | null;
  estimatedDeliveryDate: string | null;
  deliveredAt: string | null;
}

export interface OrderStatusHistory {
  status: OrderStatus;
  updatedAt: string;
}

export type PaymentStatus = 'PENDING' | 'PAID';
