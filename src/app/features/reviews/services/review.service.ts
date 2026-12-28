import { inject, Injectable } from '@angular/core';

import { HttpClient } from '@angular/common/http';

import { map } from 'rxjs';

import { environment } from '@env/environment';

import {
  ProductReviewsResponse,
  MyReviewResponse,
  SaveReviewRequest,
  SaveReviewResponse,
  DeleteReviewResponse,
} from '../models/review.model';

@Injectable({
  providedIn: 'root',
})
export class ReviewService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/reviews`;

  // Get Product Reviews
  getProductReviews(productId: string, page = 1, limit = 5) {
    return this.http
      .get<ProductReviewsResponse>(`${this.apiUrl}/${encodeURIComponent(productId)}`, {
        params: {
          page,
          limit,
        },
      })
      .pipe(
        map((response) => {
          if (!response.success) {
            throw new Error(response.message || 'Unable to fetch product reviews.');
          }

          return response;
        }),
      );
  }

  // Get Current User Review & Eligibility
  getMyReview(productId: string) {
    return this.http
      .get<MyReviewResponse>(`${this.apiUrl}/${encodeURIComponent(productId)}/me`)
      .pipe(
        map((response) => {
          if (!response.success) {
            throw new Error(response.message || 'Unable to fetch your review.');
          }

          return response;
        }),
      );
  }

  // Create Or Update Review
  saveReview(productId: string, payload: SaveReviewRequest) {
    return this.http
      .put<SaveReviewResponse>(`${this.apiUrl}/${encodeURIComponent(productId)}/me`, payload)
      .pipe(
        map((response) => {
          if (!response.success || !response.review) {
            throw new Error(response.message || 'Unable to save review.');
          }

          return response;
        }),
      );
  }

  // Delete Own Review
  deleteReview(productId: string) {
    return this.http
      .delete<DeleteReviewResponse>(`${this.apiUrl}/${encodeURIComponent(productId)}/me`)
      .pipe(
        map((response) => {
          if (!response.success) {
            throw new Error(response.message || 'Unable to delete review.');
          }

          return response;
        }),
      );
  }
}
