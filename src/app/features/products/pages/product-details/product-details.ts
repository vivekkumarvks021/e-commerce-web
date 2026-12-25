import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';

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
import { ProductService } from '../../services/product.service';
import { getProductImageUrl } from '../../utils/product-image.util';
import { CartFacade } from '@features/cart/services/cart.facade';

@Component({
  selector: 'app-product-details',
  imports: [RouterLink, MatIconModule],
  templateUrl: './product-details.html',
  styleUrl: './product-details.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductDetails implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  private readonly retry$ = new Subject<void>();

  readonly product = signal<Product | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal('');

  private readonly failedImageUrl = signal('');

  readonly imageUrl = computed(() => getProductImageUrl(this.product()?.productImage));

  readonly showImage = computed(
    () => !!this.imageUrl() && this.failedImageUrl() !== this.imageUrl(),
  );

  private readonly cartFacade = inject(CartFacade);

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

          if (!productId) {
            this.isLoading.set(false);
            return of(null);
          }

          return this.productService.getProductById(productId).pipe(
            catchError((error: unknown) => {
              if (error instanceof HttpErrorResponse) {
                this.errorMessage.set(error.error?.message || 'Unable to fetch product details');
              } else if (error instanceof Error) {
                this.errorMessage.set(error.message);
              } else {
                this.errorMessage.set('Something went wrong');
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

  retry(): void {
    this.retry$.next();
  }

  onImageError(): void {
    this.failedImageUrl.set(this.imageUrl());
  }

  onAddToCart(): void {
    const product = this.product();

    if (product) {
      this.cartFacade.addProduct(product);
    }
  }
}
