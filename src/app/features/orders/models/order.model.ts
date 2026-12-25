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
}

export interface OrderItem {
  productId: string;
  title: string;
  productImage: string;
  quantity: number;
  unitPriceInPaise: number;
  totalInPaise: number;
}

export type OrderStatus = 'PLACED' | 'CONFIRMED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export interface Order {
  orderId: string;
  items: OrderItem[];
  shippingAddress: ShippingAddress;
  subtotalInPaise: number;
  deliveryChargeInPaise: number;
  totalInPaise: number;
  status: OrderStatus;
  paymentMethod: 'COD';
  paymentStatus: 'PENDING' | 'PAID' | 'CANCELLED';
  createdAt: string;
}

export interface OrderResponse {
  success: boolean;
  message?: string;
  order: Order;
}
