import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { CartFacade } from '../../services/cart.facade';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { map, of, switchMap, timer } from 'rxjs';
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
  readonly subtotal = this.cartFacade.subtotal;
  readonly isEmpty = this.cartFacade.isEmpty;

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
    this.cartFacade.items().map((item) => {
      const availableQuantity = getRemainingStock(item.product);

      const isUnavailable = item.product.isActive === false;

      const isOutOfStock = availableQuantity === 0;

      const hasInsufficientStock = item.quantity > availableQuantity;

      return {
        ...item,

        imageUrl: getProductImageUrl(item.product.productImage),

        itemTotal: (Math.round(Number(item.product.price) * 100) * item.quantity) / 100,

        availableQuantity,

        isUnavailable,

        isOutOfStock,

        hasInsufficientStock,

        canIncrease: this.cartFacade.canAddProduct(item.product),

        canDecrease: item.quantity > 1,
      };
    }),
  );

  readonly checkoutButtonClass = computed(() => {
    if (this.canCheckout()) {
      return 'bg-amber-400 text-indigo-950 hover:bg-amber-500';
    }

    if (
      this.isSaving() &&
      !this.showSaveIndicator() &&
      !this.hasStockConflicts() &&
      !this.hasUnavailableProducts()
    ) {
      return 'bg-amber-400 text-indigo-950 cursor-wait';
    }

    return 'bg-slate-200 text-slate-500 cursor-not-allowed';
  });

  readonly missingProductIds = computed(() => {
    const visibleProductIds = new Set(
      this.cartFacade.items().map((item) => item.product.productId),
    );

    return this.unavailableProductIds().filter((productId) => !visibleProductIds.has(productId));
  });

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

    if (this.hasStockConflicts() || this.hasUnavailableProducts()) {
      return 'Resolve Cart Issues';
    }

    return 'Proceed to Checkout';
  });

  increaseQuantity(productId: string): void {
    this.cartFacade.increaseQuantity(productId);
  }

  decreaseQuantity(productId: string): void {
    this.cartFacade.decreaseQuantity(productId);
  }

  removeProduct(productId: string): void {
    this.cartFacade.removeProduct(productId);
  }

  clearCart(): void {
    this.cartFacade.clearCart();
  }

  retrySave(): void {
    this.cartFacade.retrySave();
  }

  retryLoad(): void {
    if (!this.isLoading() && !this.isReady()) {
      this.cartFacade.loadCart();
    }
  }

  showImage(imageUrl: string): boolean {
    return !!imageUrl && !this.failedImages().includes(imageUrl);
  }

  onImageError(imageUrl: string): void {
    this.failedImages.update((images) => [...images, imageUrl]);
  }
}
