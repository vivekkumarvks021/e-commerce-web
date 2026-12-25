import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

import { MatIconModule } from '@angular/material/icon';

import { Product } from '../../models/product.model';
import { environment } from '@env/environment';

@Component({
  selector: 'app-product-card',
  imports: [MatIconModule],
  templateUrl: './product-card.html',
  styleUrl: './product-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCard {
  readonly product = input.required<Product>();

  readonly cartEnabled = input(false);

  readonly addToCart = output<Product>();

  private readonly failedImageUrl = signal('');

  readonly imageUrl = computed(() => {
    const imagePath = this.product().productImage;

    if (!imagePath) {
      return '';
    }

    const fileName = imagePath.replace(/\\/g, '/').split('/').pop();

    if (!fileName || fileName === '.' || fileName === '..') {
      return '';
    }

    return `${environment.apiUrl}/public/images/${encodeURIComponent(fileName)}`;
  });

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
