import { computed, inject, Injectable } from '@angular/core';

import { Store } from '@ngrx/store';

import { defer, filter, map, of, take, Observable } from 'rxjs';

import { Product } from '@features/products/models/product.model';

import { getProductPricing } from '@features/products/utils/product-pricing.util';

import { selectCartState } from '../store/cart.reducer';

import { cartActions } from '../store/cart.actions';

import {
  selectCartItems,
  selectCartCount,
  selectCartSubtotal,
  selectCartPricedItems,
  selectCartPricing,
  selectCartMrpSubtotal,
  selectCartProductDiscount,
  selectHasCartPricingErrors,
  selectIsCartEmpty,
} from '../store/cart.selectors';

import { canAddQuantity, getRemainingStock } from '../utils/cart-inventory.util';

@Injectable({
  providedIn: 'root',
})
export class CartFacade {
  private readonly store = inject(Store);

  private readonly state = this.store.selectSignal(selectCartState);

  // Cart Selectors
  readonly items = this.store.selectSignal(selectCartItems);

  readonly count = this.store.selectSignal(selectCartCount);

  readonly isEmpty = this.store.selectSignal(selectIsCartEmpty);

  // Pricing Selectors
  readonly pricedItems = this.store.selectSignal(selectCartPricedItems);

  readonly pricing = this.store.selectSignal(selectCartPricing);

  readonly subtotal = this.store.selectSignal(selectCartSubtotal);

  readonly mrpSubtotal = this.store.selectSignal(selectCartMrpSubtotal);

  readonly productDiscount = this.store.selectSignal(selectCartProductDiscount);

  readonly hasPricingErrors = this.store.selectSignal(selectHasCartPricingErrors);

  readonly hasDiscount = computed(() => !this.hasPricingErrors() && this.productDiscount() > 0);

  // Loading State
  readonly isReady = computed(() => this.state().loaded);

  readonly isLoading = computed(() => this.state().loading);

  readonly isSaving = computed(() => this.state().pendingSaves > 0);

  readonly hasUnsavedChanges = computed(() => this.state().hasUnsavedChanges);

  // Error State
  readonly loadError = computed(() => this.state().loadError);

  readonly saveError = computed(() => this.state().saveError);

  // Inventory State
  readonly stockConflicts = computed(() => this.state().stockConflicts);

  readonly unavailableProductIds = computed(() => this.state().unavailableProductIds);

  readonly hasStockConflicts = computed(() => this.stockConflicts().length > 0);

  readonly hasUnavailableProducts = computed(() => this.unavailableProductIds().length > 0);

  // Checkout Eligibility
  readonly canCheckout = computed(
    () =>
      this.isReady() &&
      !this.isEmpty() &&
      !this.isLoading() &&
      !this.isSaving() &&
      !this.hasUnsavedChanges() &&
      !this.hasStockConflicts() &&
      !this.hasUnavailableProducts() &&
      !this.hasPricingErrors(),
  );

  // Get Product Quantity In Cart
  getCartQuantity(productId: string): number {
    return this.items().find((item) => item.product.productId === productId)?.quantity ?? 0;
  }

  // Get Remaining Stock
  getRemainingStock(product: Product): number {
    return getRemainingStock(
      product,

      this.getCartQuantity(product.productId),
    );
  }

  // Check Add Product Eligibility
  canAddProduct(product: Product, quantity = 1): boolean {
    return (
      this.isReady() &&
      getProductPricing(product.price, product.mrp) !== null &&
      canAddQuantity(
        product,

        this.getCartQuantity(product.productId),

        quantity,
      )
    );
  }

  // Load Cart
  loadCart(): void {
    this.store.dispatch(cartActions.loadCart());
  }

  // Reset Cart
  resetCart(): void {
    this.store.dispatch(cartActions.resetCart());
  }

  // Retry Failed Save
  retrySave(): void {
    if (this.isReady() && !this.isSaving() && this.hasUnsavedChanges()) {
      this.store.dispatch(cartActions.retrySave());
    }
  }

  // Add Product
  addProduct(product: Product, quantity = 1): boolean {
    if (!this.canAddProduct(product, quantity)) {
      return false;
    }

    this.store.dispatch(
      cartActions.addProduct({
        product,
        quantity,
      }),
    );

    return true;
  }

  // Remove Product
  removeProduct(productId: string): void {
    if (!this.isReady()) {
      return;
    }

    const exists =
      this.getCartQuantity(productId) > 0 || this.unavailableProductIds().includes(productId);

    if (!exists) {
      return;
    }

    this.store.dispatch(cartActions.removeProduct({ productId }));
  }

  // Increase Product Quantity
  increaseQuantity(productId: string): void {
    const item = this.pricedItems().find((item) => item.product.productId === productId);

    if (!item || !item.linePricing || !this.canAddProduct(item.product)) {
      return;
    }

    this.store.dispatch(
      cartActions.increaseQuantity({
        productId,
      }),
    );
  }

  // Decrease Product Quantity
  decreaseQuantity(productId: string): void {
    if (!this.isReady() || this.getCartQuantity(productId) <= 1) {
      return;
    }

    this.store.dispatch(
      cartActions.decreaseQuantity({
        productId,
      }),
    );
  }

  // Decrease Quantity Or Remove Product
  decreaseOrRemoveProduct(productId: string): void {
    if (!this.isReady()) {
      return;
    }

    const quantity = this.getCartQuantity(productId);

    if (quantity === 1) {
      this.removeProduct(productId);

      return;
    }

    if (quantity > 1) {
      this.decreaseQuantity(productId);
    }
  }

  // Clear Cart
  clearCart(): void {
    this.store.dispatch(cartActions.clearCart());
  }

  // Resolve All Stock Conflicts
  resolveStockConflicts(): Observable<void> {
    return defer(() => {
      const currentState = this.state();

      if (
        !currentState.loaded ||
        currentState.loading ||
        currentState.pendingSaves > 0 ||
        currentState.hasUnsavedChanges
      ) {
        throw new Error('Cart is not ready for stock correction.');
      }

      if (!currentState.stockConflicts.length && !currentState.unavailableProductIds.length) {
        return of(undefined);
      }

      const version = currentState.sessionVersion;

      this.store.dispatch(cartActions.resolveStockConflicts());

      return this.store.select(selectCartState).pipe(
        filter((state) => state.sessionVersion !== version || state.pendingSaves === 0),

        take(1),

        map((state) => {
          if (state.sessionVersion !== version || !state.loaded) {
            throw new Error('Cart session has changed.');
          }

          if (state.hasUnsavedChanges || state.saveError) {
            throw new Error(state.saveError || 'Unable to synchronize cart.');
          }

          if (state.stockConflicts.length || state.unavailableProductIds.length) {
            throw new Error('Stock availability has changed again. Please review your cart.');
          }
        }),
      );
    });
  }
}
