import { createFeature, createReducer, on } from '@ngrx/store';

import { cartActions } from './cart.actions';
import { CartItem, CartState } from '../models/cart.model';

const initialState: CartState = {
  cartId: null,
  items: [],
  unavailableProductIds: [],
  loading: false,
  loaded: false,
  pendingSaves: 0,
  loadError: null,
  saveError: null,
  sessionVersion: 0,
};

function updateItems(state: CartState, updater: (items: CartItem[]) => CartItem[]): CartState {
  if (!state.loaded) {
    return state;
  }

  return {
    ...state,
    items: updater(state.items),
    pendingSaves: state.pendingSaves + 1,
    saveError: null,
  };
}

export const cartFeature = createFeature({
  name: 'cart',

  reducer: createReducer(
    initialState,

    on(cartActions.loadCart, (state) => ({
      ...initialState,
      loading: true,
      sessionVersion: state.sessionVersion + 1,
    })),

    on(cartActions.loadCartSuccess, (state, { cart, version }) =>
      version !== state.sessionVersion
        ? state
        : {
            ...state,
            ...cart,
            loading: false,
            loaded: true,
          },
    ),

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

    on(cartActions.addProduct, (state, { product }) =>
      updateItems(state, (items) => {
        const existingItem = items.find((item) => item.product.productId === product.productId);

        if (existingItem) {
          return items.map((item) =>
            item.product.productId === product.productId
              ? { ...item, quantity: item.quantity + 1 }
              : item,
          );
        }

        return [...items, { product, quantity: 1 }];
      }),
    ),

    on(cartActions.removeProduct, (state, { productId }) =>
      updateItems(state, (items) => items.filter((item) => item.product.productId !== productId)),
    ),

    on(cartActions.increaseQuantity, (state, { productId }) =>
      updateItems(state, (items) =>
        items.map((item) =>
          item.product.productId === productId ? { ...item, quantity: item.quantity + 1 } : item,
        ),
      ),
    ),

    on(cartActions.decreaseQuantity, (state, { productId }) =>
      updateItems(state, (items) =>
        items.map((item) =>
          item.product.productId === productId
            ? { ...item, quantity: Math.max(1, item.quantity - 1) }
            : item,
        ),
      ),
    ),

    on(cartActions.clearCart, (state) => updateItems(state, () => [])),

    on(cartActions.retrySave, (state) => updateItems(state, (items) => items)),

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
        saveError: null,
      };
    }),

    on(cartActions.saveCartFailure, (state, { error, version }) => {
      if (version !== state.sessionVersion) {
        return state;
      }

      const pendingSaves = Math.max(0, state.pendingSaves - 1);

      return {
        ...state,
        pendingSaves,
        saveError: pendingSaves === 0 ? error : null,
      };
    }),

    on(cartActions.resetCart, (state) => ({
      ...initialState,
      sessionVersion: state.sessionVersion + 1,
    })),
  ),
});

export const { selectCartState, selectItems } = cartFeature;
