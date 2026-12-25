import { createFeature, createReducer, on } from '@ngrx/store';

import { CartState } from '../models/cart.model';
import { cartActions } from './cart.actions';

const initialState: CartState = {
  items: [],
};

export const cartFeature = createFeature({
  name: 'cart',

  reducer: createReducer(
    initialState,

    // Add Product
    on(cartActions.addProduct, (state, { product }) => {
      const existingItem = state.items.find((item) => item.product.productId === product.productId);

      if (existingItem) {
        return {
          ...state,

          items: state.items.map((item) =>
            item.product.productId === product.productId
              ? {
                  ...item,
                  quantity: item.quantity + 1,
                }
              : item,
          ),
        };
      }

      return {
        ...state,

        items: [
          ...state.items,
          {
            product,
            quantity: 1,
          },
        ],
      };
    }),

    // Remove Product
    on(cartActions.removeProduct, (state, { productId }) => ({
      ...state,

      items: state.items.filter((item) => item.product.productId !== productId),
    })),

    // Increase Quantity
    on(cartActions.increaseQuantity, (state, { productId }) => ({
      ...state,

      items: state.items.map((item) =>
        item.product.productId === productId
          ? {
              ...item,
              quantity: item.quantity + 1,
            }
          : item,
      ),
    })),

    // Decrease Quantity
    on(cartActions.decreaseQuantity, (state, { productId }) => ({
      ...state,

      items: state.items.map((item) =>
        item.product.productId === productId
          ? {
              ...item,
              quantity: Math.max(1, item.quantity - 1),
            }
          : item,
      ),
    })),

    // Clear Cart
    on(cartActions.clearCart, () => initialState),
  ),
});

export const { selectCartState, selectItems } = cartFeature;
