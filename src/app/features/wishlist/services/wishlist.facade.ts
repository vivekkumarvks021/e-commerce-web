import { inject, Injectable } from '@angular/core';

import { Store } from '@ngrx/store';

import { Product } from '@features/products/models/product.model';

import { wishlistActions } from '../store/wishlist.actions';

import {
  selectWishlistItems,
  selectWishlistCount,
  selectWishlistProductIds,
  selectWishlistLoading,
  selectWishlistLoaded,
  selectWishlistPendingOperations,
  selectWishlistLoadError,
  selectWishlistMutationError,
  selectIsWishlistEmpty,
} from '../store/wishlist.selectors';

@Injectable({
  providedIn: 'root',
})
export class WishlistFacade {
  private readonly store = inject(Store);

  // Wishlist State
  readonly items = this.store.selectSignal(selectWishlistItems);

  readonly count = this.store.selectSignal(selectWishlistCount);

  readonly isEmpty = this.store.selectSignal(selectIsWishlistEmpty);

  readonly productIds = this.store.selectSignal(selectWishlistProductIds);

  readonly isLoading = this.store.selectSignal(selectWishlistLoading);

  readonly isReady = this.store.selectSignal(selectWishlistLoaded);

  readonly loadError = this.store.selectSignal(selectWishlistLoadError);

  readonly mutationError = this.store.selectSignal(selectWishlistMutationError);

  private readonly pendingOperations = this.store.selectSignal(selectWishlistPendingOperations);

  // Load Wishlist
  loadWishlist(): void {
    if (this.isLoading() || Object.keys(this.pendingOperations()).length) {
      return;
    }

    this.store.dispatch(wishlistActions.loadWishlist());
  }

  // Check If Product Is Wishlisted
  isWishlisted(productId: string): boolean {
    return this.productIds().has(productId);
  }

  // Check Product-Level Loading
  isUpdating(productId: string): boolean {
    return !!this.pendingOperations()[productId];
  }

  // Add Product
  addProduct(product: Product): void {
    if (
      !this.isReady() ||
      this.isLoading() ||
      this.isUpdating(product.productId) ||
      this.isWishlisted(product.productId) ||
      product.isActive === false
    ) {
      return;
    }

    this.store.dispatch(
      wishlistActions.addProduct({
        product,

        requestId: crypto.randomUUID(),
      }),
    );
  }

  // Remove Product
  removeProduct(productId: string): void {
    if (
      !this.isReady() ||
      this.isLoading() ||
      this.isUpdating(productId) ||
      !this.isWishlisted(productId)
    ) {
      return;
    }

    this.store.dispatch(
      wishlistActions.removeProduct({
        productId,

        requestId: crypto.randomUUID(),
      }),
    );
  }

  // Toggle Wishlist Product
  toggleProduct(product: Product): void {
    if (!this.isReady() || this.isLoading() || this.isUpdating(product.productId)) {
      return;
    }

    if (this.isWishlisted(product.productId)) {
      this.removeProduct(product.productId);
    } else {
      this.addProduct(product);
    }
  }

  // Clear Mutation Error
  clearMutationError(): void {
    this.store.dispatch(wishlistActions.clearMutationError());
  }

  // Reset Wishlist On Logout
  resetWishlist(): void {
    this.store.dispatch(wishlistActions.resetWishlist());
  }
}
