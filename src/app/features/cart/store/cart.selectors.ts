import { createSelector } from '@ngrx/store';

import { selectItems } from './cart.reducer';

import { getProductPricing, ProductPricing } from '@features/products/utils/product-pricing.util';

const MAX_SAFE_AMOUNT = BigInt(Number.MAX_SAFE_INTEGER);

export interface CartItemPricing {
  mrpTotalInPaise: number;
  totalInPaise: number;
  discountInPaise: number;
}

export interface CartPricing {
  mrpSubtotalInPaise: number;
  subtotalInPaise: number;
  productDiscountInPaise: number;
}

export const selectCartItems = selectItems;

// Calculate Individual Cart Item Pricing
const calculateItemPricing = (
  pricing: ProductPricing | null,
  quantity: number,
): CartItemPricing | null => {
  if (!pricing || !Number.isSafeInteger(quantity) || quantity < 1) {
    return null;
  }

  const mrpTotal = BigInt(pricing.mrpInPaise) * BigInt(quantity);

  const sellingTotal = BigInt(pricing.priceInPaise) * BigInt(quantity);

  if (mrpTotal > MAX_SAFE_AMOUNT || sellingTotal > MAX_SAFE_AMOUNT || sellingTotal > mrpTotal) {
    return null;
  }

  return {
    mrpTotalInPaise: Number(mrpTotal),

    totalInPaise: Number(sellingTotal),

    discountInPaise: Number(mrpTotal - sellingTotal),
  };
};

// Total Product Quantity
export const selectCartCount = createSelector(
  selectCartItems,

  (items) => items.reduce((total, item) => total + item.quantity, 0),
);

// Cart Items With Pricing
export const selectCartPricedItems = createSelector(
  selectCartItems,

  (items) =>
    items.map((item) => {
      const pricing = getProductPricing(item.product.price, item.product.mrp);

      const linePricing = calculateItemPricing(pricing, item.quantity);

      return {
        ...item,

        pricing,

        linePricing,
      };
    }),
);

// Complete Cart Pricing
export const selectCartPricing = createSelector(
  selectCartPricedItems,

  (items): CartPricing | null => {
    let mrpSubtotal = 0n;

    let subtotal = 0n;

    for (const item of items) {
      if (!item.linePricing) {
        return null;
      }

      mrpSubtotal += BigInt(item.linePricing.mrpTotalInPaise);

      subtotal += BigInt(item.linePricing.totalInPaise);
    }

    if (mrpSubtotal > MAX_SAFE_AMOUNT || subtotal > MAX_SAFE_AMOUNT || subtotal > mrpSubtotal) {
      return null;
    }

    return {
      mrpSubtotalInPaise: Number(mrpSubtotal),

      subtotalInPaise: Number(subtotal),

      productDiscountInPaise: Number(mrpSubtotal - subtotal),
    };
  },
);

// Cart Subtotal In Rupees
export const selectCartSubtotal = createSelector(
  selectCartPricing,

  (pricing) => (pricing?.subtotalInPaise ?? 0) / 100,
);

// Cart MRP Subtotal In Rupees
export const selectCartMrpSubtotal = createSelector(
  selectCartPricing,

  (pricing) => (pricing?.mrpSubtotalInPaise ?? 0) / 100,
);

// Product Level Discount In Rupees
export const selectCartProductDiscount = createSelector(
  selectCartPricing,

  (pricing) => (pricing?.productDiscountInPaise ?? 0) / 100,
);

// Cart Pricing Error
export const selectHasCartPricingErrors = createSelector(
  selectCartPricing,

  (pricing) => pricing === null,
);

// Cart Empty State
export const selectIsCartEmpty = createSelector(
  selectCartItems,

  (items) => items.length === 0,
);
