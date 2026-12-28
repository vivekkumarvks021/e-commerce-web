export interface ProductReview {
  reviewId: string;

  productId: string;

  reviewerName: string;

  rating: number;

  comment: string;

  verifiedPurchase: boolean;

  createdAt: string;

  updatedAt: string;
}

export interface RatingDistribution {
  rating: number;

  count: number;

  percentage: number;
}

export interface RatingSummary {
  averageRating: number;

  totalRatings: number;

  ratingDistribution: RatingDistribution[];
}

export interface ReviewPagination {
  page: number;

  limit: number;

  total: number;

  totalPages: number;
}

export interface ProductReviewsResponse {
  success: boolean;

  message?: string;

  summary: RatingSummary;

  reviews: ProductReview[];

  pagination: ReviewPagination;
}

export interface MyReviewResponse {
  success: boolean;

  message?: string;

  canReview: boolean;

  review: ProductReview | null;
}

export interface SaveReviewRequest {
  rating: number;

  comment: string;
}

export interface SaveReviewResponse {
  success: boolean;

  message: string;

  review: ProductReview;
}

export interface DeleteReviewResponse {
  success: boolean;

  message: string;

  deleted: boolean;
}

export interface ReviewDialogData {
  productId: string;

  productTitle: string;

  review: ProductReview | null;
}

export type ReviewDialogResult =
  | {
      status: 'saved';

      review: ProductReview;

      message: string;
    }
  | {
      status: 'refresh';
    };
