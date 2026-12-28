export type CouponDiscountType = 'PERCENTAGE' | 'FIXED';

export type CouponStatus = 'ACTIVE' | 'INACTIVE' | 'SCHEDULED' | 'EXPIRED' | 'EXHAUSTED';

export type CouponStatusFilter = 'all' | Lowercase<CouponStatus>;

// Coupon Details
export interface Coupon {
  couponId: string;
  code: string;
  description: string;

  discountType: CouponDiscountType;
  discountValue: number;

  minOrderAmountInPaise: number;
  maxDiscountInPaise: number | null;

  startsAt: string;
  expiresAt: string;

  usageLimit: number | null;
  perUserUsageLimit: number;

  usedCount: number;
  remainingUsage: number | null;

  isActive: boolean;
  status: CouponStatus;

  createdBy: string;
  updatedBy: string | null;

  createdAt: string;
  updatedAt: string;
}

// Coupon Summary
export interface CouponSummary {
  totalCoupons: number;
  activeCoupons: number;
  totalRedemptions: number;
}

// Coupon Summary Response
export interface CouponSummaryResponse {
  success: boolean;
  message?: string;
  summary: CouponSummary;
}

// Create Coupon Request
export interface CreateCouponRequest {
  code: string;
  description: string;

  discountType: CouponDiscountType;
  discountValue: number;

  minOrderAmountInPaise: number;
  maxDiscountInPaise: number | null;

  startsAt: string;
  expiresAt: string;

  usageLimit: number | null;
  perUserUsageLimit: number;

  isActive?: boolean;
}

// Update Coupon Request
export type UpdateCouponRequest = Omit<CreateCouponRequest, 'code' | 'isActive'>;

// Coupon List Query
export interface CouponQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: CouponStatusFilter;
}

// Pagination
export interface CouponPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// Coupon List Response
export interface CouponListResponse {
  success: boolean;
  message?: string;
  coupons: Coupon[];
  pagination: CouponPagination;
}

// Single Coupon Response
export interface CouponResponse {
  success: boolean;
  message?: string;
  coupon: Coupon;
  alreadyUpdated?: boolean;
}

// Customer Coupon Validation Request
export interface ValidateCouponRequest {
  couponCode: string;
}

// Applied Coupon Snapshot
export interface AppliedCoupon {
  couponId: string;
  code: string;
  description: string;

  discountType: CouponDiscountType;
  discountValue: number;
  discountInPaise: number;
}

// Checkout Pricing
export interface CheckoutPricing {
  mrpSubtotalInPaise: number;
  subtotalInPaise: number;
  productDiscountInPaise: number;
  couponDiscountInPaise: number;
  deliveryChargeInPaise: number;
  totalInPaise: number;
  totalSavingsInPaise: number;
}

// Coupon Validation Response
export interface CouponValidationResponse {
  success: boolean;
  message?: string;
  coupon: AppliedCoupon;
  pricing: CheckoutPricing;
}
