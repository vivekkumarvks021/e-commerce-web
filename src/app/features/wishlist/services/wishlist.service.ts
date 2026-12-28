import { inject, Injectable } from '@angular/core';

import { HttpClient } from '@angular/common/http';

import { Observable, map } from 'rxjs';

import { environment } from '@env/environment';

import {
  WishlistResponse,
  WishlistSnapshot,
  WishlistMutationResponse,
} from '../models/wishlist.model';

@Injectable({
  providedIn: 'root',
})
export class WishlistService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/wishlist`;

  // Get Current User Wishlist
  getMyWishlist(): Observable<WishlistSnapshot> {
    return this.http.get<WishlistResponse>(`${this.apiUrl}/me`).pipe(
      map((response) => {
        if (!response.success || !response.wishlist) {
          throw new Error(response.message || 'Unable to fetch wishlist.');
        }

        return response.wishlist;
      }),
    );
  }

  // Add Product To Wishlist
  addProduct(productId: string): Observable<WishlistMutationResponse> {
    return this.http
      .put<WishlistMutationResponse>(`${this.apiUrl}/${encodeURIComponent(productId)}`, {})
      .pipe(
        map((response) => {
          if (!response.success) {
            throw new Error(response.message || 'Unable to add product to wishlist.');
          }

          return response;
        }),
      );
  }

  // Remove Product From Wishlist
  removeProduct(productId: string): Observable<WishlistMutationResponse> {
    return this.http
      .delete<WishlistMutationResponse>(`${this.apiUrl}/${encodeURIComponent(productId)}`)
      .pipe(
        map((response) => {
          if (!response.success) {
            throw new Error(response.message || 'Unable to remove product from wishlist.');
          }

          return response;
        }),
      );
  }
}
