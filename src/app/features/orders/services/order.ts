import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs';

import { environment } from '@env/environment';

import { OrderResponse, PlaceOrderRequest } from '../models/order.model';

@Injectable({
  providedIn: 'root',
})
export class OrderService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/orders`;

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
}
