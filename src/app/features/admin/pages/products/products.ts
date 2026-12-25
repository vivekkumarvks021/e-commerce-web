import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';

import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';

import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';

import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { environment } from '@env/environment';
import { Product } from '@features/products/models/product.model';

import { AdminProductService } from '../../services/admin-product.service';

@Component({
  selector: 'app-products',
  imports: [RouterLink, CurrencyPipe, MatIconModule, MatPaginatorModule, MatSnackBarModule],
  templateUrl: './products.html',
})
export class Products implements OnInit {
  private readonly productService = inject(AdminProductService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  readonly products = signal<Product[]>([]);

  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  readonly deletingId = signal<string | null>(null);

  readonly search = signal('');
  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);

  readonly filteredProducts = computed(() => {
    const search = this.search().trim().toLowerCase();

    return this.products().filter(
      (product) =>
        product.title.toLowerCase().includes(search) ||
        product.category.toLowerCase().includes(search),
    );
  });

  readonly paginatedProducts = computed(() => {
    const start = this.pageIndex() * this.pageSize();

    return this.filteredProducts().slice(start, start + this.pageSize());
  });

  ngOnInit(): void {
    this.loadProducts();
  }

  loadProducts(): void {
    if (this.isLoading()) return;

    this.isLoading.set(true);
    this.error.set(null);

    this.productService
      .getProducts()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: (products) => {
          this.products.set(products);
          this.pageIndex.set(0);
        },

        error: (error: unknown) => {
          this.error.set(this.getErrorMessage(error, 'Unable to load products.'));
        },
      });
  }

  onSearch(event: Event): void {
    const input = event.target as HTMLInputElement;

    this.search.set(input.value);
    this.pageIndex.set(0);
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  getImageUrl(image: string): string {
    return `${environment.apiUrl.replace(/\/$/, '')}/${image.replace(/^\/+/, '')}`;
  }

  deleteProduct(product: Product): void {
    if (this.deletingId()) return;

    const confirmed = window.confirm(`Are you sure you want to delete "${product.title}"?`);

    if (!confirmed) return;

    this.deletingId.set(product.productId);

    this.productService
      .deleteProduct(product.productId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deletingId.set(null)),
      )
      .subscribe({
        next: (response) => {
          this.products.update((products) =>
            products.filter((item) => item.productId !== product.productId),
          );

          const lastPage = Math.max(
            0,
            Math.ceil(this.filteredProducts().length / this.pageSize()) - 1,
          );

          this.pageIndex.update((page) => Math.min(page, lastPage));

          this.snackBar.open(response.message, 'Close', {
            duration: 3000,
          });
        },

        error: (error: unknown) => {
          this.snackBar.open(this.getErrorMessage(error, 'Unable to delete product.'), 'Close', {
            duration: 3000,
          });
        },
      });
  }

  private getErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return error instanceof Error ? error.message : fallback;
  }
}
