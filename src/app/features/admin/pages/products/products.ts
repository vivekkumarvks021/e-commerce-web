import {
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
  TemplateRef,
} from '@angular/core';

import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';

import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';

import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';

import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { finalize } from 'rxjs';

import { environment } from '@env/environment';

import { Product, ProductStatusFilter } from '@features/products/models/product.model';

import { AdminProductService } from '../../services/admin-product';

import {
  StockAdjustmentDialog,
  StockAdjustmentDialogData,
} from '@features/admin/components/stock-adjustment-dialog/stock-adjustment-dialog';

// Stock Availability Filter
type StockFilter = 'all' | 'in-stock' | 'low-stock' | 'out-of-stock';

// Inventory Summary Card
interface InventorySummaryCard {
  label: string;
  value: number;
  icon: string;
  iconClass: string;
  filter: StockFilter;
}

@Component({
  selector: 'app-products',

  imports: [
    RouterLink,
    CurrencyPipe,
    MatIconModule,
    MatPaginatorModule,
    MatSnackBarModule,
    MatDialogModule,
    MatMenuModule,
  ],

  templateUrl: './products.html',
})
export class Products implements OnInit {
  private readonly productService = inject(AdminProductService);

  private readonly snackBar = inject(MatSnackBar);

  private readonly destroyRef = inject(DestroyRef);

  private readonly dialog = inject(MatDialog);

  private readonly route = inject(ActivatedRoute);

  private readonly router = inject(Router);

  // Product State
  readonly products = signal<Product[]>([]);

  readonly isLoading = signal(false);

  readonly error = signal<string | null>(null);

  readonly statusUpdatingId = signal<string | null>(null);

  // Search & Filters
  readonly search = signal('');

  readonly statusFilter = signal<ProductStatusFilter>('active');

  readonly stockFilter = signal<StockFilter>('all');

  // Pagination
  readonly pageIndex = signal(0);

  readonly pageSize = signal(10);

  // Inventory Configuration
  readonly lowStockThreshold = 5;

  // Dialog References
  private stockDialogRef: MatDialogRef<StockAdjustmentDialog, boolean> | null = null;

  private statusDialogRef: MatDialogRef<unknown, boolean> | null = null;

  // Inventory Summary Cards
  readonly inventoryCards = computed<InventorySummaryCard[]>(() => {
    const activeProducts = this.products().filter((product) => product.isActive);

    const inStock = activeProducts.filter(
      (product) => product.stockQuantity > this.lowStockThreshold,
    ).length;

    const lowStock = activeProducts.filter(
      (product) => product.stockQuantity > 0 && product.stockQuantity <= this.lowStockThreshold,
    ).length;

    const outOfStock = activeProducts.filter((product) => product.stockQuantity === 0).length;

    return [
      {
        label: 'Active Products',

        value: activeProducts.length,

        icon: 'inventory_2',

        iconClass: 'bg-violet-100 text-violet-600',

        filter: 'all',
      },

      {
        label: 'In Stock',

        value: inStock,

        icon: 'check_circle_outline',

        iconClass: 'bg-emerald-100 text-emerald-600',

        filter: 'in-stock',
      },

      {
        label: 'Low Stock',

        value: lowStock,

        icon: 'warning_amber',

        iconClass: 'bg-amber-100 text-amber-600',

        filter: 'low-stock',
      },

      {
        label: 'Out of Stock',

        value: outOfStock,

        icon: 'remove_shopping_cart',

        iconClass: 'bg-red-100 text-red-600',

        filter: 'out-of-stock',
      },
    ];
  });

  // Filter Products
  readonly filteredProducts = computed(() => {
    const search = this.search().trim().toLowerCase();

    const status = this.statusFilter();

    const stock = this.stockFilter();

    return this.products().filter((product) => {
      // Search Filter
      const matchesSearch =
        product.title.toLowerCase().includes(search) ||
        product.category.toLowerCase().includes(search);

      // Product Status Filter
      const matchesStatus =
        status === 'all' ||
        (status === 'active' && product.isActive) ||
        (status === 'inactive' && !product.isActive);

      // Stock Availability Filter
      let matchesStock = true;

      if (stock !== 'all') {
        if (!product.isActive) {
          matchesStock = false;
        } else {
          switch (stock) {
            case 'in-stock':
              matchesStock = product.stockQuantity > this.lowStockThreshold;

              break;

            case 'low-stock':
              matchesStock =
                product.stockQuantity > 0 && product.stockQuantity <= this.lowStockThreshold;

              break;

            case 'out-of-stock':
              matchesStock = product.stockQuantity === 0;

              break;
          }
        }
      }

      return matchesSearch && matchesStatus && matchesStock;
    });
  });

  // Paginated Products
  readonly paginatedProducts = computed(() => {
    const start = this.pageIndex() * this.pageSize();

    return this.filteredProducts().slice(start, start + this.pageSize());
  });

  // Component Initialization
  ngOnInit(): void {
    this.initializeQueryParams();

    this.loadProducts();
  }

  // Validate Product Status Filter
  private parseStatusFilter(value: string | null): ProductStatusFilter {
    if (value === 'inactive' || value === 'all') {
      return value;
    }

    return 'active';
  }

  // Validate Stock Filter
  private parseStockFilter(value: string | null): StockFilter {
    if (value === 'in-stock' || value === 'low-stock' || value === 'out-of-stock') {
      return value;
    }

    return 'all';
  }

  // Read Dashboard Navigation Filters
  private initializeQueryParams(): void {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const status = this.parseStatusFilter(params.get('status'));

      const stock = status === 'inactive' ? 'all' : this.parseStockFilter(params.get('stock'));

      const filtersChanged = this.statusFilter() !== status || this.stockFilter() !== stock;

      this.statusFilter.set(status);

      this.stockFilter.set(stock);

      if (filtersChanged) {
        this.pageIndex.set(0);
      }
    });
  }

  // Synchronize Filters With URL
  private syncFiltersToUrl(): void {
    void this.router.navigate([], {
      relativeTo: this.route,

      queryParams: {
        status: this.statusFilter(),

        stock: this.stockFilter() === 'all' ? null : this.stockFilter(),

        // Clear Legacy Restock Parameter
        adjustStock: null,
      },

      queryParamsHandling: 'merge',

      replaceUrl: true,
    });
  }

  // Load All Products
  loadProducts(): void {
    if (this.isLoading() || this.statusUpdatingId()) {
      return;
    }

    this.isLoading.set(true);

    this.error.set(null);

    this.productService
      .getProducts('all')
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isLoading.set(false);
        }),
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

  // Search Products
  onSearch(event: Event): void {
    const input = event.target as HTMLInputElement;

    this.search.set(input.value);

    this.pageIndex.set(0);
  }

  // Filter Products By Active Status
  onStatusChange(event: Event): void {
    if (this.isLoading() || this.statusUpdatingId()) {
      return;
    }

    const select = event.target as HTMLSelectElement;

    const status = select.value;

    if (status !== 'active' && status !== 'inactive' && status !== 'all') {
      return;
    }

    this.statusFilter.set(status);

    // Reset Stock Filter For Inactive Products
    if (status === 'inactive') {
      this.stockFilter.set('all');
    }

    this.pageIndex.set(0);

    this.syncFiltersToUrl();
  }

  // Filter Products By Stock Availability
  onStockFilterChange(event: Event): void {
    if (this.isLoading() || this.statusUpdatingId() || this.statusFilter() === 'inactive') {
      return;
    }

    const select = event.target as HTMLSelectElement;

    const stock = select.value;

    if (
      stock !== 'all' &&
      stock !== 'in-stock' &&
      stock !== 'low-stock' &&
      stock !== 'out-of-stock'
    ) {
      return;
    }

    this.stockFilter.set(stock);

    this.pageIndex.set(0);

    this.syncFiltersToUrl();
  }

  // Filter By Inventory Summary Card
  onSummaryFilter(filter: StockFilter): void {
    if (this.isLoading() || this.error() || this.statusUpdatingId()) {
      return;
    }

    this.statusFilter.set('active');

    this.stockFilter.set(filter);

    this.search.set('');

    this.pageIndex.set(0);

    this.syncFiltersToUrl();
  }

  // Reset All Filters
  resetFilters(): void {
    this.search.set('');

    this.statusFilter.set('active');

    this.stockFilter.set('all');

    this.pageIndex.set(0);

    this.syncFiltersToUrl();
  }

  // Pagination
  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);

    this.pageSize.set(event.pageSize);
  }

  // Get Product Image
  getImageUrl(image: string): string {
    const baseUrl = environment.apiUrl.replace(/\/$/, '');

    const imagePath = image.replace(/^\/+/, '');

    return `${baseUrl}/${imagePath}`;
  }

  // Open Reusable Stock Adjustment Dialog
  openStockDialog(product: Product): void {
    if (
      this.stockDialogRef ||
      this.statusDialogRef ||
      this.statusUpdatingId() ||
      this.isLoading()
    ) {
      return;
    }

    const dialogRef = this.dialog.open<StockAdjustmentDialog, StockAdjustmentDialogData, boolean>(
      StockAdjustmentDialog,
      {
        width: '520px',

        maxWidth: '95vw',

        disableClose: true,

        data: {
          productId: product.productId,

          activeOnly: false,
        },
      },
    );

    this.stockDialogRef = dialogRef;

    dialogRef
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((updated) => {
        this.stockDialogRef = null;

        // Refresh Product List After Successful Adjustment
        if (updated === true) {
          this.loadProducts();
        }
      });
  }

  // Open Product Status Confirmation Dialog
  openProductStatusDialog(
    product: Product,
    template: TemplateRef<unknown>,
    activate: boolean,
  ): void {
    if (
      this.statusDialogRef ||
      this.stockDialogRef ||
      this.statusUpdatingId() ||
      this.isLoading() ||
      product.isActive === activate
    ) {
      return;
    }

    const dialogRef = this.dialog.open<
      unknown,
      {
        product: Product;
        activate: boolean;
      },
      boolean
    >(template, {
      width: '460px',

      maxWidth: '95vw',

      autoFocus: 'first-tabbable',

      data: {
        product,

        activate,
      },
    });

    this.statusDialogRef = dialogRef;

    dialogRef
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((confirmed) => {
        this.statusDialogRef = null;

        if (confirmed !== true) {
          return;
        }

        if (activate) {
          this.reactivateProduct(product);
        } else {
          this.deleteProduct(product);
        }
      });
  }

  // Deactivate Product
  private deleteProduct(product: Product): void {
    if (this.statusUpdatingId() || this.isLoading() || this.stockDialogRef || !product.isActive) {
      return;
    }

    this.statusUpdatingId.set(product.productId);

    this.productService
      .deleteProduct(product.productId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.statusUpdatingId.set(null);
        }),
      )
      .subscribe({
        next: (response) => {
          this.applyProductStatus(product.productId, false);

          this.snackBar.open(response.message, 'Close', {
            duration: 3000,
          });
        },

        error: (error: unknown) => {
          this.snackBar.open(
            this.getErrorMessage(error, 'Unable to deactivate product.'),
            'Close',
            {
              duration: 3000,
            },
          );
        },
      });
  }

  // Reactivate Product
  private reactivateProduct(product: Product): void {
    if (this.statusUpdatingId() || this.isLoading() || this.stockDialogRef || product.isActive) {
      return;
    }

    this.statusUpdatingId.set(product.productId);

    this.productService
      .reactivateProduct(product.productId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.statusUpdatingId.set(null);
        }),
      )
      .subscribe({
        next: (response) => {
          this.applyProductStatus(
            product.productId,

            response.product.isActive,

            response.product.stockQuantity,
          );

          this.snackBar.open(response.message, 'Close', {
            duration: 3000,
          });
        },

        error: (error: unknown) => {
          this.snackBar.open(this.getErrorMessage(error, 'Unable to activate product.'), 'Close', {
            duration: 3000,
          });
        },
      });
  }

  // Update Local Product Status And Pagination
  private applyProductStatus(productId: string, isActive: boolean, stockQuantity?: number): void {
    this.products.update((products) =>
      products.map((product) =>
        product.productId === productId
          ? {
              ...product,

              isActive,

              ...(stockQuantity === undefined ? {} : { stockQuantity }),
            }
          : product,
      ),
    );

    const lastPage = Math.max(0, Math.ceil(this.filteredProducts().length / this.pageSize()) - 1);

    this.pageIndex.update((page) => Math.min(page, lastPage));
  }

  // Extract API Error
  private getErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return error instanceof Error ? error.message : fallback;
  }
}
