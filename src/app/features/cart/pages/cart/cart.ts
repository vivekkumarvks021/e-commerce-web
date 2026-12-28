import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { CurrencyPipe } from '@angular/common';

import { RouterLink } from '@angular/router';

import { MatIconModule } from '@angular/material/icon';

import { toObservable, toSignal } from '@angular/core/rxjs-interop';

import { map, of, switchMap, timer } from 'rxjs';

import { CartFacade } from '../../services/cart.facade';

import { getProductImageUrl } from '@features/products/utils/product-image.util';

import { getRemainingStock } from '../../utils/cart-inventory.util';

@Component({
  selector: 'app-cart',

  imports: [RouterLink, CurrencyPipe, MatIconModule],

  templateUrl: './cart.html',

  styleUrl: './cart.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Cart {
  private readonly cartFacade = inject(CartFacade);

  // Cart State
  readonly count = this.cartFacade.count;

  readonly isEmpty = this.cartFacade.isEmpty;

  // Pricing State
  readonly pricing = this.cartFacade.pricing;

  readonly subtotal = this.cartFacade.subtotal;

  readonly mrpSubtotal = this.cartFacade.mrpSubtotal;

  readonly productDiscount = this.cartFacade.productDiscount;

  readonly hasDiscount = this.cartFacade.hasDiscount;

  readonly hasPricingErrors = this.cartFacade.hasPricingErrors;

  // Loading State
  readonly isReady = this.cartFacade.isReady;

  readonly isLoading = this.cartFacade.isLoading;

  readonly isSaving = this.cartFacade.isSaving;

  readonly hasUnsavedChanges = this.cartFacade.hasUnsavedChanges;

  // Error State
  readonly loadError = this.cartFacade.loadError;

  readonly saveError = this.cartFacade.saveError;

  // Inventory State
  readonly stockConflicts = this.cartFacade.stockConflicts;

  readonly unavailableProductIds = this.cartFacade.unavailableProductIds;

  readonly hasStockConflicts = this.cartFacade.hasStockConflicts;

  readonly hasUnavailableProducts = this.cartFacade.hasUnavailableProducts;

  readonly canCheckout = this.cartFacade.canCheckout;

  // Image State
  private readonly failedImages = signal<string[]>([]);

  // Show Saving Indicator Only For Slow Requests
  readonly showSaveIndicator = toSignal(
    toObservable(this.isSaving).pipe(
      switchMap((isSaving) => (isSaving ? timer(350).pipe(map(() => true)) : of(false))),
    ),
    {
      initialValue: false,
    },
  );

  // Prepare Cart Items
  readonly cartItems = computed(() =>
    this.cartFacade.pricedItems().map((item) => {
      const availableQuantity = getRemainingStock(item.product);

      const isUnavailable = item.product.isActive === false;

      const isOutOfStock = availableQuantity === 0;

      const hasInsufficientStock = item.quantity > availableQuantity;

      const hasPricingError = !item.linePricing;

      return {
        ...item,

        imageUrl: getProductImageUrl(item.product.productImage),

        availableQuantity,

        isUnavailable,

        isOutOfStock,

        hasInsufficientStock,

        hasPricingError,

        canIncrease: !hasPricingError && this.cartFacade.canAddProduct(item.product),

        canDecrease: item.quantity > 1,
      };
    }),
  );

  // Checkout Button Styling
  readonly checkoutButtonClass = computed(() => {
    if (this.canCheckout()) {
      return 'bg-amber-400 text-indigo-950 hover:bg-amber-500';
    }

    if (
      this.isSaving() &&
      !this.showSaveIndicator() &&
      !this.hasStockConflicts() &&
      !this.hasUnavailableProducts() &&
      !this.hasPricingErrors()
    ) {
      return 'bg-amber-400 text-indigo-950 cursor-wait';
    }

    return 'bg-slate-200 text-slate-500 cursor-not-allowed';
  });

  // Missing Product IDs
  readonly missingProductIds = computed(() => {
    const visibleProductIds = new Set(
      this.cartFacade.items().map((item) => item.product.productId),
    );

    return this.unavailableProductIds().filter((productId) => !visibleProductIds.has(productId));
  });

  // Remove Missing Products
  removeMissingProducts(): void {
    const productId = this.missingProductIds()[0];

    if (productId) {
      this.cartFacade.removeProduct(productId);
    }
  }

  // Checkout Button Text
  readonly checkoutButtonLabel = computed(() => {
    if (this.isLoading()) {
      return 'Loading Cart...';
    }

    if (this.isSaving()) {
      return 'Updating Cart...';
    }

    if (this.hasUnsavedChanges()) {
      return 'Cart Not Synchronized';
    }

    if (this.hasStockConflicts() || this.hasUnavailableProducts() || this.hasPricingErrors()) {
      return 'Resolve Cart Issues';
    }

    return 'Proceed to Checkout';
  });

  // Increase Quantity
  increaseQuantity(productId: string): void {
    this.cartFacade.increaseQuantity(productId);
  }

  // Decrease Quantity
  decreaseQuantity(productId: string): void {
    this.cartFacade.decreaseQuantity(productId);
  }

  // Remove Product
  removeProduct(productId: string): void {
    this.cartFacade.removeProduct(productId);
  }

  // Clear Cart
  clearCart(): void {
    this.cartFacade.clearCart();
  }

  // Retry Cart Save
  retrySave(): void {
    this.cartFacade.retrySave();
  }

  // Retry Cart Load
  retryLoad(): void {
    if (!this.isLoading() && !this.isReady()) {
      this.cartFacade.loadCart();
    }
  }

  // Check Image Availability
  showImage(imageUrl: string): boolean {
    return !!imageUrl && !this.failedImages().includes(imageUrl);
  }

  // Handle Image Error
  onImageError(imageUrl: string): void {
    this.failedImages.update((images) => [...images, imageUrl]);
  }
}
