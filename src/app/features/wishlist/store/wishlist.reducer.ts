import { createFeature, createReducer, on } from '@ngrx/store';

import { wishlistActions } from './wishlist.actions';

import { WishlistState, WishlistItem, WishlistOperationType } from '../models/wishlist.model';

const initialState: WishlistState = {
  items: [],

  loading: false,

  loaded: false,

  loadError: null,

  mutationError: null,

  pendingOperations: {},

  sessionVersion: 0,
};

// Start Product-Level Operation
const startOperation = (
  state: WishlistState,
  productId: string,
  requestId: string,
  type: WishlistOperationType,
): WishlistState => {
  if (!state.loaded || state.loading || state.pendingOperations[productId]) {
    return state;
  }

  return {
    ...state,

    mutationError: null,

    pendingOperations: {
      ...state.pendingOperations,

      [productId]: {
        requestId,
        type,
      },
    },
  };
};

// Validate Pending Operation
const isMatchingOperation = (
  state: WishlistState,
  productId: string,
  requestId: string,
  version: number,
): boolean => {
  return (
    state.sessionVersion === version && state.pendingOperations[productId]?.requestId === requestId
  );
};

// Remove Completed Operation
const removePendingOperation = (state: WishlistState, productId: string) => {
  const pendingOperations = {
    ...state.pendingOperations,
  };

  delete pendingOperations[productId];

  return pendingOperations;
};

export const wishlistFeature = createFeature({
  name: 'wishlist',

  reducer: createReducer(
    initialState,

    // Load Wishlist
    on(wishlistActions.loadWishlist, (state) => {
      if (state.loading || Object.keys(state.pendingOperations).length) {
        return state;
      }

      return {
        ...state,

        loading: true,

        loadError: null,
      };
    }),

    // Load Wishlist Success
    on(wishlistActions.loadWishlistSuccess, (state, { wishlist, version }) => {
      if (version !== state.sessionVersion) {
        return state;
      }

      return {
        ...state,

        items: wishlist.items,

        loading: false,

        loaded: true,

        loadError: null,
      };
    }),

    // Load Wishlist Failure
    on(wishlistActions.loadWishlistFailure, (state, { error, version }) => {
      if (version !== state.sessionVersion) {
        return state;
      }

      return {
        ...state,

        loading: false,

        loadError: error,
      };
    }),

    // Add Product Request
    on(wishlistActions.addProduct, (state, { product, requestId }) => {
      const alreadyExists = state.items.some((item) => item.productId === product.productId);

      if (alreadyExists || product.isActive === false) {
        return state;
      }

      return startOperation(state, product.productId, requestId, 'ADD');
    }),

    // Add Product Success
    on(wishlistActions.addProductSuccess, (state, { product, requestId, version }) => {
      const productId = product.productId;

      if (!isMatchingOperation(state, productId, requestId, version)) {
        return state;
      }

      const alreadyExists = state.items.some((item) => item.productId === productId);

      const wishlistItem: WishlistItem = {
        productId,

        product,

        addedAt: null,

        isUnavailable: false,
      };

      return {
        ...state,

        items: alreadyExists ? state.items : [wishlistItem, ...state.items],

        pendingOperations: removePendingOperation(state, productId),
      };
    }),

    // Remove Product Request
    on(wishlistActions.removeProduct, (state, { productId, requestId }) => {
      const exists = state.items.some((item) => item.productId === productId);

      if (!exists) {
        return state;
      }

      return startOperation(state, productId, requestId, 'REMOVE');
    }),

    // Remove Product Success
    on(wishlistActions.removeProductSuccess, (state, { productId, requestId, version }) => {
      if (!isMatchingOperation(state, productId, requestId, version)) {
        return state;
      }

      return {
        ...state,

        items: state.items.filter((item) => item.productId !== productId),

        pendingOperations: removePendingOperation(state, productId),
      };
    }),

    // Handle Mutation Failure
    on(wishlistActions.mutationFailure, (state, { productId, requestId, error, version }) => {
      if (!isMatchingOperation(state, productId, requestId, version)) {
        return state;
      }

      return {
        ...state,

        mutationError: error,

        pendingOperations: removePendingOperation(state, productId),
      };
    }),

    // Clear Mutation Error
    on(wishlistActions.clearMutationError, (state) => ({
      ...state,

      mutationError: null,
    })),

    // Reset Wishlist
    on(wishlistActions.resetWishlist, (state) => ({
      ...initialState,

      sessionVersion: state.sessionVersion + 1,
    })),
  ),
});

export const { selectWishlistState, selectItems } = wishlistFeature;
