import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';

import { map, Observable } from 'rxjs';

import { environment } from '@env/environment';

import {
  Product,
  ProductListResponse,
  ProductDetailsResponse,
  ProductQueryParams,
  StockAdjustmentRequest,
  StockAdjustmentResponse,
  StockHistoryQuery,
  StockHistoryResponse,
} from '../models/product.model';

@Injectable({
  providedIn: 'root',
})
export class ProductService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/products`;

  // Get All Products
  getProducts(query: ProductQueryParams = {}): Observable<Product[]> {
    let params = new HttpParams();

    if (query.sort) {
      params = params.set('sort', query.sort);
    }

    if (query.limit !== undefined) {
      params = params.set('limit', query.limit);
    }

    if (query.status) {
      params = params.set('status', query.status);
    }

    return this.http.get<ProductListResponse>(this.apiUrl, { params }).pipe(
      map((response) => {
        if (!response.success) {
          throw new Error(response.message || 'Unable to fetch products.');
        }

        return response.products;
      }),
    );
  }

  // Get Product By ID
  getProductById(productId: string): Observable<Product | null> {
    return this.http
      .get<ProductDetailsResponse>(`${this.apiUrl}/${encodeURIComponent(productId)}`)
      .pipe(
        map((response) => {
          if (!response.success) {
            throw new Error(response.message || 'Unable to fetch product.');
          }

          return response.product[0] ?? null;
        }),
      );
  }

  // Update Product Stock
  updateProductStock(
    productId: string,
    payload: StockAdjustmentRequest,
  ): Observable<StockAdjustmentResponse> {
    return this.http
      .patch<StockAdjustmentResponse>(
        `${this.apiUrl}/${encodeURIComponent(productId)}/stock`,
        payload,
      )
      .pipe(
        map((response) => {
          if (!response.success) {
            throw new Error(response.message || 'Unable to update product stock.');
          }

          return response;
        }),
      );
  }

  // Get Product Stock History
  getStockHistory(
    productId: string,
    query: StockHistoryQuery = {},
  ): Observable<StockHistoryResponse> {
    const { page = 1, limit = 10, movementType } = query;

    let params = new HttpParams().set('page', page).set('limit', limit);

    if (movementType) {
      params = params.set('movementType', movementType);
    }

    return this.http
      .get<StockHistoryResponse>(`${this.apiUrl}/${encodeURIComponent(productId)}/stock-history`, {
        params,
      })
      .pipe(
        map((response) => {
          if (!response.success) {
            throw new Error(response.message || 'Unable to fetch stock history.');
          }

          return response;
        }),
      );
  }
}
