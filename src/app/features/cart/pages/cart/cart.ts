import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';

import { MatIconModule } from '@angular/material/icon';

import { CartFacade } from '../../services/cart.facade';

import { getProductImageUrl } from '@features/products/utils/product-image.util';

@Component({
  selector: 'app-cart',
  imports: [RouterLink, CurrencyPipe, MatIconModule],
  templateUrl: './cart.html',
  styleUrl: './cart.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Cart {
  private readonly cartFacade = inject(CartFacade);

  readonly count = this.cartFacade.count;
  readonly subtotal = this.cartFacade.subtotal;
  readonly isEmpty = this.cartFacade.isEmpty;

  private readonly failedImages = signal<string[]>([]);

  readonly cartItems = computed(() =>
    this.cartFacade.items().map((item) => ({
      ...item,

      imageUrl: getProductImageUrl(item.product.productImage),

      itemTotal: (Math.round(Number(item.product.price) * 100) * item.quantity) / 100,
    })),
  );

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

  showImage(imageUrl: string): boolean {
    return !!imageUrl && !this.failedImages().includes(imageUrl);
  }

  onImageError(imageUrl: string): void {
    this.failedImages.update((images) => [...images, imageUrl]);
  }
}
