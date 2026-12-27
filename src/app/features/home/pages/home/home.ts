import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';

import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { MatIconModule } from '@angular/material/icon';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { Product } from '@features/products/models/product.model';
import { ProductService } from '@features/products/services/product';

import { ProductCard } from '@features/products/components/product-card/product-card';

import { ProductCardSkeleton } from '@features/products/components/product-card-skeleton/product-card-skeleton';

import { CartFacade } from '@features/cart/services/cart.facade';

import { getProductImageUrl } from '@features/products/utils/product-image.util';

@Component({
  selector: 'app-home',

  imports: [RouterLink, MatIconModule, ProductCard, ProductCardSkeleton],

  templateUrl: './home.html',
  styleUrl: './home.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cartFacade = inject(CartFacade);

  readonly products = signal<Product[]>([]);
  readonly isLoading = signal(false);
  readonly errorMessage = signal('');

  readonly heroImageFailed = signal(false);

  readonly skeletonItems = [1, 2, 3, 4, 5, 6];

  // Cart State
  readonly cartEnabled = this.cartFacade.isReady;

  // Latest Products
  readonly latestProducts = computed(() => this.products().slice(0, 6));

  // Hero Product
  readonly heroProduct = computed(() => this.products()[0] ?? null);

  readonly heroImage = computed(() => getProductImageUrl(this.heroProduct()?.productImage));

  // Categories With Product Count
  readonly categories = computed(() => {
    const categoryMap = new Map<string, number>();

    this.products().forEach((product) => {
      const category = product.category;

      if (category) {
        categoryMap.set(category, (categoryMap.get(category) ?? 0) + 1);
      }
    });

    return Array.from(categoryMap, ([name, count]) => ({ name, count }));
  });

  ngOnInit(): void {
    this.loadProducts();
  }

  // Load Products
  loadProducts(): void {
    if (this.isLoading()) {
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');
    this.heroImageFailed.set(false);

    this.productService
      .getProducts({ sort: 'desc' })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: (products) => {
          this.products.set(products);
        },

        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse) {
            this.errorMessage.set(error.error?.message || 'Unable to fetch products');
          } else if (error instanceof Error) {
            this.errorMessage.set(error.message);
          } else {
            this.errorMessage.set('Something went wrong');
          }
        },
      });
  }

  // Get Product Quantity In Cart
  getCartQuantity(productId: string): number {
    return this.cartFacade.getCartQuantity(productId);
  }

  // Add Product To Cart
  onAddToCart(product: Product): void {
    this.cartFacade.addProduct(product);
  }

  // Increase Product Quantity
  onIncreaseQuantity(productId: string): void {
    this.cartFacade.increaseQuantity(productId);
  }

  // Decrease Quantity Or Remove Product
  onDecreaseQuantity(productId: string): void {
    this.cartFacade.decreaseOrRemoveProduct(productId);
  }
}
