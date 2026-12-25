import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { map, Observable } from 'rxjs';

import { environment } from '@env/environment';

import {
  Product,
  ProductListResponse,
  ProductDetailsResponse,
  ProductQueryParams,
} from '../models/product.model';

@Injectable({
  providedIn: 'root',
})
export class ProductService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/products`;

  getProducts(query: ProductQueryParams = {}): Observable<Product[]> {
    let params = new HttpParams();

    if (query.sort) {
      params = params.set('sort', query.sort);
    }

    if (query.limit !== undefined) {
      params = params.set('limit', query.limit);
    }

    return this.http.get<ProductListResponse>(this.apiUrl, { params }).pipe(
      map((response) => {
        if (!response.success) {
          throw new Error(response.message || 'Unable to fetch products');
        }

        return response.products;
      }),
    );
  }

  getProductById(productId: string): Observable<Product | null> {
    return this.http
      .get<ProductDetailsResponse>(`${this.apiUrl}/${encodeURIComponent(productId)}`)
      .pipe(
        map((response) => {
          if (!response.success) {
            throw new Error(response.message || 'Unable to fetch product');
          }

          return response.product[0] ?? null;
        }),
      );
  }
}
