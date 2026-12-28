import { createActionGroup, emptyProps, props } from '@ngrx/store';

import { Product } from '@features/products/models/product.model';

import { WishlistSnapshot } from '../models/wishlist.model';

export const wishlistActions = createActionGroup({
  source: 'Wishlist',

  events: {
    // Load Wishlist
    'Load Wishlist': emptyProps(),

    'Load Wishlist Success': props<{
      wishlist: WishlistSnapshot;
      version: number;
    }>(),

    'Load Wishlist Failure': props<{
      error: string;
      version: number;
    }>(),

    // Add Product
    'Add Product': props<{
      product: Product;
      requestId: string;
    }>(),

    'Add Product Success': props<{
      product: Product;
      requestId: string;
      version: number;
    }>(),

    // Remove Product
    'Remove Product': props<{
      productId: string;
      requestId: string;
    }>(),

    'Remove Product Success': props<{
      productId: string;
      requestId: string;
      version: number;
    }>(),

    // Mutation Failure
    'Mutation Failure': props<{
      productId: string;
      requestId: string;
      error: string;
      version: number;
    }>(),

    // Clear Error
    'Clear Mutation Error': emptyProps(),

    // Reset Wishlist On Logout
    'Reset Wishlist': emptyProps(),
  },
});
