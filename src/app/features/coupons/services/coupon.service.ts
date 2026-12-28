import { inject, Injectable } from '@angular/core';

import { HttpClient, HttpParams } from '@angular/common/http';

import { map, Observable } from 'rxjs';

import { environment } from '@env/environment';

import type {
  Coupon,
  CouponQuery,
  CouponListResponse,
  CouponResponse,
  CouponSummary,
  CouponSummaryResponse,
  CreateCouponRequest,
  UpdateCouponRequest,
  CouponValidationResponse,
  ValidateCouponRequest,
} from '../models/coupon.model';

@Injectable({
  providedIn: 'root',
})
export class CouponService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/coupons`;

  private readonly adminUrl = `${this.apiUrl}/admin`;

  // Get Coupon Summary - Admin
  getCouponSummary(): Observable<CouponSummary> {
    return this.http.get<CouponSummaryResponse>(`${this.adminUrl}/summary`).pipe(
      map((response) => {
        if (!response.success || !response.summary) {
          throw new Error(response.message || 'Unable to fetch coupon summary.');
        }

        return response.summary;
      }),
    );
  }

  // Get All Coupons - Admin
  getCoupons(query: CouponQuery = {}): Observable<CouponListResponse> {
    let params = new HttpParams()
      .set('page', query.page ?? 1)
      .set('limit', query.limit ?? 10)
      .set('status', query.status ?? 'all');

    if (query.search?.trim()) {
      params = params.set('search', query.search.trim());
    }

    return this.http.get<CouponListResponse>(this.adminUrl, { params }).pipe(
      map((response) => {
        if (!response.success) {
          throw new Error(response.message || 'Unable to fetch coupons.');
        }

        return response;
      }),
    );
  }

  // Get Single Coupon - Admin
  getCoupon(couponId: string): Observable<Coupon> {
    return this.http.get<CouponResponse>(`${this.adminUrl}/${encodeURIComponent(couponId)}`).pipe(
      map((response) => {
        if (!response.success || !response.coupon) {
          throw new Error(response.message || 'Coupon not found.');
        }

        return response.coupon;
      }),
    );
  }

  // Create Coupon - Admin
  createCoupon(payload: CreateCouponRequest): Observable<CouponResponse> {
    return this.http.post<CouponResponse>(this.adminUrl, payload).pipe(
      map((response) => {
        if (!response.success || !response.coupon) {
          throw new Error(response.message || 'Unable to create coupon.');
        }

        return response;
      }),
    );
  }

  // Update Coupon - Admin
  updateCoupon(couponId: string, payload: UpdateCouponRequest): Observable<CouponResponse> {
    return this.http
      .put<CouponResponse>(`${this.adminUrl}/${encodeURIComponent(couponId)}`, payload)
      .pipe(
        map((response) => {
          if (!response.success || !response.coupon) {
            throw new Error(response.message || 'Unable to update coupon.');
          }

          return response;
        }),
      );
  }

  // Activate Or Deactivate Coupon - Admin
  updateCouponStatus(couponId: string, isActive: boolean): Observable<CouponResponse> {
    return this.http
      .patch<CouponResponse>(`${this.adminUrl}/${encodeURIComponent(couponId)}/status`, {
        isActive,
      })
      .pipe(
        map((response) => {
          if (!response.success || !response.coupon) {
            throw new Error(response.message || 'Unable to update coupon status.');
          }

          return response;
        }),
      );
  }

  // Validate Coupon - Customer Checkout
  validateCoupon(couponCode: string): Observable<CouponValidationResponse> {
    const payload: ValidateCouponRequest = {
      couponCode: couponCode.trim().toUpperCase(),
    };

    return this.http.post<CouponValidationResponse>(`${this.apiUrl}/validate`, payload).pipe(
      map((response) => {
        if (!response.success || !response.coupon || !response.pricing) {
          throw new Error(response.message || 'Unable to apply coupon.');
        }

        return response;
      }),
    );
  }
}
