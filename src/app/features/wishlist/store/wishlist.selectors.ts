import { createSelector } from '@ngrx/store';

import { selectWishlistState, selectItems } from './wishlist.reducer';

// Wishlist Items
export const selectWishlistItems = selectItems;

// Total Wishlist Products
export const selectWishlistCount = createSelector(
  selectWishlistItems,

  (items) => items.length,
);

// Wishlist Product IDs
export const selectWishlistProductIds = createSelector(
  selectWishlistItems,

  (items) => new Set(items.map((item) => item.productId)),
);

// Empty Wishlist
export const selectIsWishlistEmpty = createSelector(
  selectWishlistItems,

  (items) => items.length === 0,
);

// Wishlist Loading
export const selectWishlistLoading = createSelector(
  selectWishlistState,

  (state) => state.loading,
);

// Wishlist Loaded
export const selectWishlistLoaded = createSelector(
  selectWishlistState,

  (state) => state.loaded,
);

// Pending Product Operations
export const selectWishlistPendingOperations = createSelector(
  selectWishlistState,

  (state) => state.pendingOperations,
);

// Loading Error
export const selectWishlistLoadError = createSelector(
  selectWishlistState,

  (state) => state.loadError,
);

// Mutation Error
export const selectWishlistMutationError = createSelector(
  selectWishlistState,

  (state) => state.mutationError,
);
