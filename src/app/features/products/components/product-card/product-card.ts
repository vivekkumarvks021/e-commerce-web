import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

import { CurrencyPipe } from '@angular/common';

import { MatIconModule } from '@angular/material/icon';

import { RouterLink } from '@angular/router';

import { getProductImageUrl } from '../../utils/product-image.util';

import { Product } from '../../models/product.model';

@Component({
  selector: 'app-product-card',

  imports: [MatIconModule, RouterLink, CurrencyPipe],

  templateUrl: './product-card.html',

  styleUrl: './product-card.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCard {
  // Inputs
  readonly product = input.required<Product>();

  readonly cartEnabled = input(false);

  readonly cartQuantity = input(0);

  // Outputs
  readonly addToCart = output<Product>();

  // Inventory Configuration
  readonly lowStockThreshold = 5;

  // Image State
  private readonly failedImageUrl = signal('');

  readonly imageUrl = computed(() => getProductImageUrl(this.product().productImage));

  readonly showImage = computed(
    () => !!this.imageUrl() && this.failedImageUrl() !== this.imageUrl(),
  );

  // Product Availability
  readonly isActive = computed(() => this.product().isActive !== false);

  // Available Stock
  readonly stockQuantity = computed(() => {
    const quantity = this.product().stockQuantity;

    return Number.isSafeInteger(quantity) && quantity >= 0 ? quantity : 0;
  });

  // Out Of Stock
  readonly isOutOfStock = computed(() => this.stockQuantity() === 0);

  // Low Stock
  readonly isLowStock = computed(
    () => this.stockQuantity() > 0 && this.stockQuantity() <= this.lowStockThreshold,
  );

  // Cart Stock Limit
  readonly isStockLimitReached = computed(
    () => this.stockQuantity() > 0 && this.cartQuantity() >= this.stockQuantity(),
  );

  // Add To Cart Availability
  readonly canAddToCart = computed(
    () =>
      this.cartEnabled() && this.isActive() && !this.isOutOfStock() && !this.isStockLimitReached(),
  );

  // Add To Cart Button Label
  readonly cartButtonLabel = computed(() => {
    if (!this.isActive()) {
      return 'Unavailable';
    }

    if (this.isOutOfStock()) {
      return 'Out of Stock';
    }

    if (this.isStockLimitReached()) {
      return 'Stock Limit Reached';
    }

    return 'Add to Cart';
  });

  // Handle Image Error
  onImageError(): void {
    this.failedImageUrl.set(this.imageUrl());
  }

  // Add Product To Cart
  onAddToCart(): void {
    if (!this.canAddToCart()) {
      return;
    }

    this.addToCart.emit(this.product());
  }
}
