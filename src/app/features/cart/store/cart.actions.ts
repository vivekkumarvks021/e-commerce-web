import { createActionGroup, emptyProps, props } from '@ngrx/store';

import { Product } from '@features/products/models/product.model';

export const cartActions = createActionGroup({
  source: 'Cart',

  events: {
    'Add Product': props<{ product: Product }>(),

    'Remove Product': props<{ productId: string }>(),

    'Increase Quantity': props<{ productId: string }>(),

    'Decrease Quantity': props<{ productId: string }>(),

    'Clear Cart': emptyProps(),
  },
});
