import { createSelector } from '@ngrx/store';

import { selectItems } from './cart.reducer';

export const selectCartItems = selectItems;

// Total Product Quantity
export const selectCartCount = createSelector(
  selectCartItems,

  (items) => items.reduce((total, item) => total + item.quantity, 0),
);

// Cart Subtotal
export const selectCartSubtotal = createSelector(
  selectCartItems,

  (items) =>
    items.reduce(
      (total, item) => total + Math.round(Number(item.product.price) * 100) * item.quantity,
      0,
    ) / 100,
);

// Cart Empty State
export const selectIsCartEmpty = createSelector(
  selectCartItems,

  (items) => items.length === 0,
);
