import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';

import { CartProductPayload, CartResponse, CartSnapshot } from '../models/cart.model';

@Injectable({
  providedIn: 'root',
})
export class CartService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/carts/me`;

  getCart(): Observable<CartSnapshot> {
    return this.http.get<CartResponse>(this.apiUrl).pipe(map((response) => response.cart));
  }

  saveCart(products: CartProductPayload[]): Observable<CartSnapshot> {
    return this.http
      .put<CartResponse>(this.apiUrl, { products })
      .pipe(map((response) => response.cart));
  }
}
