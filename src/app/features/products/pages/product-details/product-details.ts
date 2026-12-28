import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';

import { CurrencyPipe } from '@angular/common';

import { HttpErrorResponse } from '@angular/common/http';

import { ActivatedRoute, RouterLink } from '@angular/router';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  catchError,
  combineLatest,
  distinctUntilChanged,
  finalize,
  map,
  of,
  startWith,
  Subject,
  switchMap,
} from 'rxjs';

import { MatIconModule } from '@angular/material/icon';

import { Product } from '../../models/product.model';

import { ProductService } from '../../services/product';

import { getProductImageUrl } from '../../utils/product-image.util';

import { getProductPricing } from '../../utils/product-pricing.util';

import { CartFacade } from '@features/cart/services/cart.facade';

import { ProductReviews } from '@features/reviews/components/product-reviews/product-reviews';

@Component({
  selector: 'app-product-details',

  imports: [RouterLink, MatIconModule, CurrencyPipe, ProductReviews],

  templateUrl: './product-details.html',

  styleUrl: './product-details.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductDetails implements OnInit {
  private readonly productService = inject(ProductService);

  private readonly route = inject(ActivatedRoute);

  private readonly destroyRef = inject(DestroyRef);

  private readonly cartFacade = inject(CartFacade);

  private readonly retry$ = new Subject<void>();

  // Product State
  readonly product = signal<Product | null>(null);

  readonly isLoading = signal(true);

  readonly errorMessage = signal('');

  // Quantity State
  private readonly selectedQuantity = signal(1);

  readonly lowStockThreshold = 5;

  // Cart State
  readonly isCartReady = this.cartFacade.isReady;

  readonly isCartLoading = this.cartFacade.isLoading;

  readonly isCartSaving = this.cartFacade.isSaving;

  readonly cartLoadError = this.cartFacade.loadError;

  readonly cartSaveError = this.cartFacade.saveError;

  // Image State
  private readonly failedImageUrl = signal('');

  readonly imageUrl = computed(() => getProductImageUrl(this.product()?.productImage));

  readonly showImage = computed(
    () => !!this.imageUrl() && this.failedImageUrl() !== this.imageUrl(),
  );

  // Product Pricing
  readonly pricing = computed(() => {
    const product = this.product();

    if (!product) {
      return null;
    }

    return getProductPricing(product.price, product.mrp);
  });

  readonly hasDiscount = computed(() => this.pricing()?.hasDiscount ?? false);

  readonly discountPercentage = computed(() => this.pricing()?.discountPercentage ?? 0);

  // Discount Badge Label
  readonly discountBadgeLabel = computed(() => {
    if (!this.hasDiscount()) {
      return '';
    }

    const percentage = this.discountPercentage();

    return percentage > 0 ? `${percentage}% OFF` : 'OFFER';
  });

  // Product Active Status
  readonly isActive = computed(() => !!this.product() && this.product()?.isActive !== false);

  // Available Stock
  readonly stockQuantity = computed(() => {
    const quantity = this.product()?.stockQuantity ?? 0;

    return Number.isSafeInteger(quantity) && quantity >= 0 ? quantity : 0;
  });

  // Out Of Stock
  readonly isOutOfStock = computed(() => this.stockQuantity() === 0);

  // Low Stock
  readonly isLowStock = computed(
    () => this.stockQuantity() > 0 && this.stockQuantity() <= this.lowStockThreshold,
  );

  // Existing Quantity In Cart
  readonly cartQuantity = computed(() => {
    const product = this.product();

    return product ? this.cartFacade.getCartQuantity(product.productId) : 0;
  });

  // Maximum Additional Quantity
  readonly maxQuantity = computed(() => {
    const product = this.product();

    if (!product || !this.isCartReady()) {
      return 0;
    }

    return this.cartFacade.getRemainingStock(product);
  });

  // Effective Selected Quantity
  readonly quantity = computed(() => {
    const maxQuantity = this.maxQuantity();

    return maxQuantity > 0 ? Math.min(this.selectedQuantity(), maxQuantity) : 0;
  });

  // Add To Cart Eligibility
  readonly canAddToCart = computed(() => {
    const product = this.product();

    return (
      !!product &&
      this.pricing() !== null &&
      !this.isCartSaving() &&
      this.cartFacade.canAddProduct(product, this.quantity())
    );
  });

  // Add To Cart Button Label
  readonly cartButtonLabel = computed(() => {
    if (!this.isActive()) {
      return 'Product Unavailable';
    }

    if (this.isOutOfStock()) {
      return 'Out of Stock';
    }

    if (!this.pricing()) {
      return 'Price Unavailable';
    }

    if (!this.isCartReady()) {
      return this.isCartLoading() ? 'Loading Cart...' : 'Cart Unavailable';
    }

    if (this.isCartSaving()) {
      return 'Updating Cart...';
    }

    if (this.maxQuantity() === 0) {
      return 'Stock Limit Reached';
    }

    return 'Add to Cart';
  });

  ngOnInit(): void {
    const productId$ = this.route.paramMap.pipe(
      map((params) => params.get('productId')),

      distinctUntilChanged(),
    );

    combineLatest([productId$, this.retry$.pipe(startWith(undefined))])
      .pipe(
        switchMap(([productId]) => {
          this.isLoading.set(true);

          this.errorMessage.set('');

          this.product.set(null);

          this.failedImageUrl.set('');

          this.selectedQuantity.set(1);

          if (!productId) {
            this.isLoading.set(false);

            return of(null);
          }

          return this.productService.getProductById(productId).pipe(
            catchError((error: unknown) => {
              if (error instanceof HttpErrorResponse) {
                this.errorMessage.set(error.error?.message || 'Unable to fetch product details.');
              } else if (error instanceof Error) {
                this.errorMessage.set(error.message);
              } else {
                this.errorMessage.set('Something went wrong.');
              }

              return of(null);
            }),

            finalize(() => {
              this.isLoading.set(false);
            }),
          );
        }),

        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((product) => {
        this.product.set(product);
      });
  }

  // Retry Product Details
  retry(): void {
    this.retry$.next();
  }

  // Retry Cart Loading
  retryCart(): void {
    if (!this.isCartReady() && !this.isCartLoading()) {
      this.cartFacade.loadCart();
    }
  }

  // Handle Image Error
  onImageError(): void {
    this.failedImageUrl.set(this.imageUrl());
  }

  // Increase Selected Quantity
  increaseQuantity(): void {
    if (this.quantity() >= this.maxQuantity() || this.isCartSaving() || !this.pricing()) {
      return;
    }

    this.selectedQuantity.set(this.quantity() + 1);
  }

  // Decrease Selected Quantity
  decreaseQuantity(): void {
    if (this.quantity() <= 1 || this.isCartSaving()) {
      return;
    }

    this.selectedQuantity.set(this.quantity() - 1);
  }

  // Add Product To Cart
  onAddToCart(): void {
    const product = this.product();

    if (!product || !this.canAddToCart()) {
      return;
    }

    const added = this.cartFacade.addProduct(product, this.quantity());

    if (added) {
      this.selectedQuantity.set(1);
    }
  }
}
