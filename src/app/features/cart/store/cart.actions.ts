import { createActionGroup, emptyProps, props } from '@ngrx/store';

import { Product } from '../../products/models/product.model';
import { CartSnapshot } from '../models/cart.model';

export const cartActions = createActionGroup({
  source: 'Cart',

  events: {
    'Load Cart': emptyProps(),

    'Load Cart Success': props<{
      cart: CartSnapshot;
      version: number;
    }>(),

    'Load Cart Failure': props<{
      error: string;
      version: number;
    }>(),

    'Add Product': props<{
      product: Product;
      quantity: number;
    }>(),

    'Remove Product': props<{
      productId: string;
    }>(),

    'Increase Quantity': props<{
      productId: string;
    }>(),

    'Decrease Quantity': props<{
      productId: string;
    }>(),

    'Clear Cart': emptyProps(),

    'Save Cart Success': props<{
      cart: CartSnapshot;
      version: number;
    }>(),

    'Save Cart Failure': props<{
      error: string;
      version: number;
      serverCart: CartSnapshot | null;
    }>(),

    'Retry Save': emptyProps(),

    'Reset Cart': emptyProps(),
    'Resolve Stock Conflicts': emptyProps(),
  },
});
