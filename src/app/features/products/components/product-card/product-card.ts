import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

import { MatIconModule } from '@angular/material/icon';
import { getProductImageUrl } from '../../utils/product-image.util';
import { Product } from '../../models/product.model';
import { environment } from '@env/environment';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-product-card',
  imports: [MatIconModule, RouterLink],
  templateUrl: './product-card.html',
  styleUrl: './product-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCard {
  readonly product = input.required<Product>();

  readonly cartEnabled = input(false);

  readonly addToCart = output<Product>();

  private readonly failedImageUrl = signal('');

  readonly imageUrl = computed(() => getProductImageUrl(this.product().productImage));

  readonly showImage = computed(
    () => !!this.imageUrl() && this.failedImageUrl() !== this.imageUrl(),
  );

  onImageError(): void {
    this.failedImageUrl.set(this.imageUrl());
  }

  onAddToCart(): void {
    this.addToCart.emit(this.product());
  }
}
