import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { CurrencyPipe } from '@angular/common';

import { RouterLink } from '@angular/router';

import { MatIconModule } from '@angular/material/icon';

import { Product } from '../../models/product.model';

import { getProductImageUrl } from '../../utils/product-image.util';

import { getProductPricing } from '../../utils/product-pricing.util';

import { WishlistFacade } from '@features/wishlist/services/wishlist.facade';

@Component({
  selector: 'app-product-card',

  imports: [MatIconModule, RouterLink, CurrencyPipe],

  templateUrl: './product-card.html',

  styleUrl: './product-card.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCard {
  private readonly wishlistFacade = inject(WishlistFacade);

  // Inputs
  readonly product = input.required<Product>();

  readonly cartEnabled = input(false);

  readonly cartQuantity = input(0);

  // Outputs
  readonly addToCart = output<Product>();

  readonly increaseQuantity = output<string>();

  readonly decreaseQuantity = output<string>();

  // Image State
  private readonly failedImageUrl = signal('');

  readonly imageUrl = computed(() => getProductImageUrl(this.product().productImage));

  readonly showImage = computed(
    () => !!this.imageUrl() && this.failedImageUrl() !== this.imageUrl(),
  );

  // Product Pricing
  readonly pricing = computed(() => {
    const product = this.product();

    return getProductPricing(product.price, product.mrp);
  });

  readonly hasDiscount = computed(() => this.pricing()?.hasDiscount ?? false);

  readonly discountPercentage = computed(() => this.pricing()?.discountPercentage ?? 0);

  readonly discountBadgeLabel = computed(() => {
    if (!this.hasDiscount()) {
      return '';
    }

    const percentage = this.discountPercentage();

    return percentage > 0 ? `${percentage}% OFF` : 'OFFER';
  });

  // Inventory State
  readonly isActive = computed(() => this.product().isActive !== false);

  readonly stockQuantity = computed(() => {
    const quantity = this.product().stockQuantity;

    return Number.isSafeInteger(quantity) && quantity >= 0 ? quantity : 0;
  });

  readonly isOutOfStock = computed(() => this.stockQuantity() === 0);

  readonly isLowStock = computed(() => this.stockQuantity() > 0 && this.stockQuantity() <= 5);

  readonly isStockLimitReached = computed(
    () => this.stockQuantity() > 0 && this.cartQuantity() >= this.stockQuantity(),
  );

  // Wishlist State
  readonly isWishlisted = computed(() =>
    this.wishlistFacade.isWishlisted(this.product().productId),
  );

  readonly isUpdatingWishlist = computed(() =>
    this.wishlistFacade.isUpdating(this.product().productId),
  );

  readonly canToggleWishlist = computed(
    () =>
      this.wishlistFacade.isReady() &&
      !this.wishlistFacade.isLoading() &&
      !this.isUpdatingWishlist() &&
      (this.isActive() || this.isWishlisted()),
  );

  readonly wishlistButtonLabel = computed(() =>
    this.isWishlisted() ? 'Remove from wishlist' : 'Add to wishlist',
  );

  // Cart State
  readonly isAddedToCart = computed(() => this.cartQuantity() > 0);

  readonly canAddToCart = computed(
    () =>
      this.cartEnabled() &&
      this.isActive() &&
      this.pricing() !== null &&
      !this.isOutOfStock() &&
      !this.isStockLimitReached(),
  );

  readonly canIncrease = computed(() => this.isAddedToCart() && this.canAddToCart());

  readonly canDecrease = computed(() => this.cartEnabled() && this.cartQuantity() > 0);

  readonly cartButtonLabel = computed(() => {
    if (!this.isActive()) {
      return 'Unavailable';
    }

    if (this.isOutOfStock()) {
      return 'Out of Stock';
    }

    if (!this.pricing()) {
      return 'Price Unavailable';
    }

    return 'Add to Cart';
  });

  // Handle Failed Image
  onImageError(): void {
    this.failedImageUrl.set(this.imageUrl());
  }

  // Toggle Wishlist
  onToggleWishlist(): void {
    if (!this.canToggleWishlist()) {
      return;
    }

    this.wishlistFacade.toggleProduct(this.product());
  }

  // Add Product To Cart
  onAddToCart(): void {
    if (!this.canAddToCart()) {
      return;
    }

    this.addToCart.emit(this.product());
  }

  // Increase Quantity
  onIncreaseQuantity(): void {
    if (!this.canIncrease()) {
      return;
    }

    this.increaseQuantity.emit(this.product().productId);
  }

  // Decrease Quantity
  onDecreaseQuantity(): void {
    if (!this.canDecrease()) {
      return;
    }

    this.decreaseQuantity.emit(this.product().productId);
  }
}
