import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs';
import { Product } from '@features/products/models/product.model';
import { environment } from '@env/environment';

interface AdminProductResponse {
  success: boolean;
  message: string;
}

interface ProductsResponse {
  success: boolean;
  products: Product[];
  message?: string;
}

@Injectable({
  providedIn: 'root',
})
export class AdminProductService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/products`;

  addProduct(payload: FormData) {
    return this.http.post<AdminProductResponse>(this.apiUrl, payload).pipe(
      map((response) => {
        if (!response.success) {
          throw new Error(response.message);
        }

        return response;
      }),
    );
  }

  getProducts() {
    return this.http
      .get<ProductsResponse>(this.apiUrl, {
        params: { sort: 'desc' },
      })
      .pipe(
        map((response) => {
          if (!response.success) {
            throw new Error(response.message || 'Unable to fetch products');
          }

          return response.products;
        }),
      );
  }

  deleteProduct(productId: string) {
    return this.http
      .delete<AdminProductResponse>(`${this.apiUrl}/${encodeURIComponent(productId)}`)
      .pipe(
        map((response) => {
          if (!response.success) {
            throw new Error(response.message);
          }

          return response;
        }),
      );
  }

  getProduct(productId: string) {
    return this.http
      .get<{ success: boolean; product: Product[] }>(
        `${this.apiUrl}/${encodeURIComponent(productId)}`,
      )
      .pipe(
        map((response) => {
          if (!response.success || !response.product?.length) {
            throw new Error('Product not found.');
          }

          return response.product[0];
        }),
      );
  }

  updateProduct(productId: string, payload: FormData) {
    return this.http
      .put<AdminProductResponse>(`${this.apiUrl}/${encodeURIComponent(productId)}`, payload)
      .pipe(
        map((response) => {
          if (!response.success) {
            throw new Error(response.message);
          }

          return response;
        }),
      );
  }
}
