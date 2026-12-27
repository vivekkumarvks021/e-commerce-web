import { createFeature, createReducer, on } from '@ngrx/store';

import { cartActions } from './cart.actions';
import { CartItem, CartState } from '../models/cart.model';

import { canAddQuantity, getRemainingStock } from '../utils/cart-inventory.util';

const initialState: CartState = {
  cartId: null,

  items: [],
  unavailableProductIds: [],
  stockConflicts: [],

  loading: false,
  loaded: false,

  pendingSaves: 0,
  saveRevision: 0,
  hasUnsavedChanges: false,

  loadError: null,
  saveError: null,

  sessionVersion: 0,
};

// Calculate Current Stock Conflicts
function getStockConflicts(items: CartItem[]) {
  return items
    .map(({ product, quantity }) => ({
      productId: product.productId,
      title: product.title,
      requestedQuantity: quantity,
      availableQuantity: getRemainingStock(product),
    }))
    .filter((item) => item.requestedQuantity > item.availableQuantity);
}

// Queue Cart Save
function queueSave(state: CartState, items: CartItem[]): CartState {
  if (!state.loaded) {
    return state;
  }

  return {
    ...state,

    items,

    stockConflicts: getStockConflicts(items),

    pendingSaves: state.pendingSaves + 1,

    saveRevision: state.saveRevision + 1,

    hasUnsavedChanges: true,

    saveError: null,
  };
}

export const cartFeature = createFeature({
  name: 'cart',

  reducer: createReducer(
    initialState,

    // Load Cart
    on(cartActions.loadCart, (state) => ({
      ...initialState,

      loading: true,

      sessionVersion: state.sessionVersion + 1,
    })),

    // Load Cart Success
    on(cartActions.loadCartSuccess, (state, { cart, version }) =>
      version !== state.sessionVersion
        ? state
        : {
            ...state,
            ...cart,

            loading: false,
            loaded: true,
            loadError: null,
          },
    ),

    // Load Cart Failure
    on(cartActions.loadCartFailure, (state, { error, version }) =>
      version !== state.sessionVersion
        ? state
        : {
            ...state,

            loading: false,
            loaded: false,
            loadError: error,
          },
    ),

    // Add Product
    on(cartActions.addProduct, (state, { product, quantity }) => {
      const existingItem = state.items.find((item) => item.product.productId === product.productId);

      const currentQuantity = existingItem?.quantity ?? 0;

      if (!state.loaded || !canAddQuantity(product, currentQuantity, quantity)) {
        return state;
      }

      const items = existingItem
        ? state.items.map((item) =>
            item.product.productId === product.productId
              ? {
                  ...item,
                  product,
                  quantity: item.quantity + quantity,
                }
              : item,
          )
        : [...state.items, { product, quantity }];

      return queueSave(state, items);
    }),

    // Remove Product
    on(cartActions.removeProduct, (state, { productId }) => {
      const exists = state.items.some((item) => item.product.productId === productId);

      if (!exists) {
        return state;
      }

      return queueSave(
        state,
        state.items.filter((item) => item.product.productId !== productId),
      );
    }),

    // Increase Quantity
    on(cartActions.increaseQuantity, (state, { productId }) => {
      const item = state.items.find((item) => item.product.productId === productId);

      if (!item || !canAddQuantity(item.product, item.quantity, 1)) {
        return state;
      }

      return queueSave(
        state,
        state.items.map((item) =>
          item.product.productId === productId
            ? {
                ...item,
                quantity: item.quantity + 1,
              }
            : item,
        ),
      );
    }),

    // Decrease Quantity
    on(cartActions.decreaseQuantity, (state, { productId }) => {
      const item = state.items.find((item) => item.product.productId === productId);

      if (!item || item.quantity <= 1) {
        return state;
      }

      return queueSave(
        state,
        state.items.map((item) =>
          item.product.productId === productId
            ? {
                ...item,
                quantity: item.quantity - 1,
              }
            : item,
        ),
      );
    }),

    // Clear Cart
    on(cartActions.clearCart, (state) => {
      if (!state.items.length && !state.unavailableProductIds.length) {
        return state;
      }

      return queueSave(state, []);
    }),

    // Retry Failed Save
    on(cartActions.retrySave, (state) => {
      if (!state.loaded || state.pendingSaves > 0 || !state.hasUnsavedChanges) {
        return state;
      }

      return queueSave(state, state.items);
    }),

    // Save Cart Success
    on(cartActions.saveCartSuccess, (state, { cart, version }) => {
      if (version !== state.sessionVersion) {
        return state;
      }

      const pendingSaves = Math.max(0, state.pendingSaves - 1);

      return {
        ...state,

        ...(pendingSaves === 0
          ? cart
          : {
              cartId: cart.cartId,
            }),

        pendingSaves,

        hasUnsavedChanges: pendingSaves > 0,

        saveError: null,
      };
    }),

    // Save Cart Failure
    on(cartActions.saveCartFailure, (state, { error, version, serverCart }) => {
      if (version !== state.sessionVersion) {
        return state;
      }

      const pendingSaves = Math.max(0, state.pendingSaves - 1);

      // Do Not Overwrite Newer Cart Changes
      if (pendingSaves > 0) {
        return {
          ...state,
          pendingSaves,
          hasUnsavedChanges: true,
        };
      }

      // Restore Authoritative Server Cart
      if (serverCart) {
        return {
          ...state,
          ...serverCart,

          pendingSaves: 0,
          hasUnsavedChanges: false,
          saveError: error,
        };
      }

      // Keep Unsaved Cart For Retry
      return {
        ...state,

        pendingSaves: 0,
        hasUnsavedChanges: true,
        saveError: error,
      };
    }),

    // Reset Cart
    on(cartActions.resetCart, (state) => ({
      ...initialState,

      sessionVersion: state.sessionVersion + 1,
    })),

    // Resolve Stock Conflicts
    on(cartActions.resolveStockConflicts, (state) => {
      if (!state.loaded || state.pendingSaves > 0 || state.hasUnsavedChanges) {
        return state;
      }

      if (!state.stockConflicts.length && !state.unavailableProductIds.length) {
        return state;
      }

      const unavailableIds = new Set(state.unavailableProductIds);

      const conflictMap = new Map(
        state.stockConflicts.map((conflict) => [conflict.productId, conflict]),
      );

      const items = state.items.flatMap((item) => {
        const productId = item.product.productId;

        // Remove Unavailable Product
        if (unavailableIds.has(productId)) {
          return [];
        }

        const conflict = conflictMap.get(productId);

        // Keep Unaffected Product
        if (!conflict) {
          return [item];
        }

        const availableQuantity = Number.isSafeInteger(conflict.availableQuantity)
          ? Math.max(0, conflict.availableQuantity)
          : 0;

        const quantity = Math.min(item.quantity, availableQuantity);

        // Remove Out Of Stock Product
        if (quantity === 0) {
          return [];
        }

        // Reduce Quantity To Available Stock
        return [
          {
            ...item,
            quantity,
          },
        ];
      });

      return queueSave(state, items);
    }),
  ),
});

export const { selectCartState, selectItems } = cartFeature;
