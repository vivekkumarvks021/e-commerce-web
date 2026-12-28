import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs';

import {
  Product,
  ProductStatusFilter,
  ProductListResponse,
  ProductDetailsResponse,
} from '@features/products/models/product.model';

import { environment } from '@env/environment';

interface AdminProductResponse {
  success: boolean;
  message: string;
}

interface ReactivateProductResponse extends AdminProductResponse {
  product: Pick<Product, 'productId' | 'isActive' | 'stockQuantity'>;
  alreadyActive: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class AdminProductService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/products`;

  // Add Product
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

  // Get Products
  getProducts(status: ProductStatusFilter = 'active') {
    return this.http
      .get<ProductListResponse>(this.apiUrl, {
        params: {
          sort: 'desc',
          status,
        },
      })
      .pipe(
        map((response) => {
          if (!response.success) {
            throw new Error(response.message || 'Unable to fetch products.');
          }

          return response.products;
        }),
      );
  }

  // Delete Product (Soft Delete)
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

  // Reactivate Product
  reactivateProduct(productId: string) {
    return this.http
      .patch<ReactivateProductResponse>(
        `${this.apiUrl}/${encodeURIComponent(productId)}/reactivate`,
        {},
      )
      .pipe(
        map((response) => {
          if (!response.success) {
            throw new Error(response.message || 'Unable to activate product.');
          }

          return response;
        }),
      );
  }

  // Get Product Details
  getProduct(productId: string) {
    return this.http
      .get<ProductDetailsResponse>(`${this.apiUrl}/${encodeURIComponent(productId)}`)
      .pipe(
        map((response): Product => {
          if (!response.success || !response.product?.length) {
            throw new Error('Product not found.');
          }

          return response.product[0];
        }),
      );
  }

  // Update Product Details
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
