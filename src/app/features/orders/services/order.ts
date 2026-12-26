import { inject, Injectable } from '@angular/core';

import { HttpClient, HttpParams } from '@angular/common/http';

import { map } from 'rxjs';

import { environment } from '@env/environment';

import {
  OrderResponse,
  OrdersResponse,
  PlaceOrderRequest,
  AdminOrdersQuery,
  AdminOrdersResponse,
  OrderStatus,
  UpdateOrderStatusResponse,
  ShipmentDetailsRequest,
} from '../models/order.model';

@Injectable({
  providedIn: 'root',
})
export class OrderService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/orders`;

  // Place Order
  placeOrder(payload: PlaceOrderRequest) {
    return this.http.post<OrderResponse>(this.apiUrl, payload).pipe(
      map((response) => {
        if (!response.success || !response.order) {
          throw new Error(response.message || 'Unable to place order.');
        }

        return response.order;
      }),
    );
  }

  // Get Order Details - Customer & Admin
  getOrder(orderId: string) {
    return this.http.get<OrderResponse>(`${this.apiUrl}/${encodeURIComponent(orderId)}`).pipe(
      map((response) => {
        if (!response.success || !response.order) {
          throw new Error(response.message || 'Order not found.');
        }

        return response.order;
      }),
    );
  }

  // Get Current User Orders
  getMyOrders(page = 1, limit = 10) {
    return this.http
      .get<OrdersResponse>(`${this.apiUrl}/me`, {
        params: { page, limit },
      })
      .pipe(
        map((response) => {
          if (!response.success) {
            throw new Error(response.message || 'Unable to fetch orders.');
          }

          return response;
        }),
      );
  }

  // Get All Orders - Admin
  getAdminOrders(query: AdminOrdersQuery = {}) {
    let params = new HttpParams().set('page', query.page ?? 1).set('limit', query.limit ?? 10);

    if (query.search?.trim()) {
      params = params.set('search', query.search.trim());
    }

    if (query.status) {
      params = params.set('status', query.status);
    }

    return this.http
      .get<AdminOrdersResponse>(`${this.apiUrl}/admin`, {
        params,
      })
      .pipe(
        map((response) => {
          if (!response.success) {
            throw new Error(response.message || 'Unable to fetch orders.');
          }

          return response;
        }),
      );
  }

  // Update Order Status - Admin
  updateOrderStatus(orderId: string, status: OrderStatus, shipment?: ShipmentDetailsRequest) {
    const payload = {
      status,
      ...(shipment ? { shipment } : {}),
    };

    return this.http
      .patch<UpdateOrderStatusResponse>(
        `${this.apiUrl}/admin/${encodeURIComponent(orderId)}/status`,
        payload,
      )
      .pipe(
        map((response) => {
          if (!response.success) {
            throw new Error(response.message || 'Unable to update order status.');
          }

          return response;
        }),
      );
  }

  cancelOrder(orderId: string) {
    return this.http
      .patch<OrderResponse>(`${this.apiUrl}/${encodeURIComponent(orderId)}/cancel`, {})
      .pipe(
        map((response) => {
          if (!response.success || !response.order) {
            throw new Error(response.message || 'Unable to cancel order.');
          }

          return response;
        }),
      );
  }

  confirmPayment(orderId: string) {
    return this.http
      .patch<OrderResponse>(
        `${this.apiUrl}/admin/${encodeURIComponent(orderId)}/confirm-payment`,
        {},
      )
      .pipe(
        map((response) => {
          if (!response.success || !response.order) {
            throw new Error(response.message || 'Unable to confirm payment.');
          }

          return {
            ...response,
            order: response.order,
          };
        }),
      );
  }
}
