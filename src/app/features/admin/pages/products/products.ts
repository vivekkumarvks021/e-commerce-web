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
import { RouterLink } from '@angular/router';

import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';

import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';

import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { finalize } from 'rxjs';

import { environment } from '@env/environment';

import {
  Product,
  ProductStatusFilter,
  StockAdjustmentRequest,
  StockAdjustmentReason,
  StockAdjustmentType,
} from '@features/products/models/product.model';

import { ProductService } from '@features/products/services/product';

import { AdminProductService } from '../../services/admin-product';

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

  private readonly inventoryService = inject(ProductService);

  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = inject(MatDialog);

  // Product State
  readonly products = signal<Product[]>([]);

  readonly isLoading = signal(false);

  readonly error = signal<string | null>(null);

  readonly deletingId = signal<string | null>(null);

  // Search & Filters
  readonly search = signal('');

  readonly statusFilter = signal<ProductStatusFilter>('active');

  readonly stockFilter = signal<StockFilter>('all');

  // Pagination
  readonly pageIndex = signal(0);

  readonly pageSize = signal(10);

  // Inventory Configuration
  readonly lowStockThreshold = 5;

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

  // Stock Adjustment State
  readonly selectedProduct = signal<Product | null>(null);

  readonly adjustmentType = signal<StockAdjustmentType>('INCREASE');

  readonly adjustmentQuantity = signal<number | null>(1);

  readonly adjustmentReason = signal<StockAdjustmentReason>('RESTOCK');

  readonly isUpdatingStock = signal(false);

  readonly stockError = signal<string | null>(null);

  readonly pendingAdjustment = signal<StockAdjustmentRequest | null>(null);

  private stockDialogRef: MatDialogRef<unknown> | null = null;

  // Adjustment Reasons
  readonly adjustmentReasons = computed<
    {
      value: StockAdjustmentReason;
      label: string;
    }[]
  >(() => {
    if (this.adjustmentType() === 'INCREASE') {
      return [
        {
          value: 'RESTOCK',

          label: 'New Stock Received',
        },

        {
          value: 'CORRECTION',

          label: 'Inventory Correction',
        },
      ];
    }

    return [
      {
        value: 'DAMAGED',

        label: 'Damaged Products',
      },

      {
        value: 'EXPIRED',

        label: 'Expired Products',
      },

      {
        value: 'LOST',

        label: 'Lost Products',
      },

      {
        value: 'CORRECTION',

        label: 'Inventory Correction',
      },
    ];
  });

  // Calculate Signed Adjustment
  readonly adjustment = computed(() => {
    const quantity = this.adjustmentQuantity();

    if (quantity === null || !Number.isSafeInteger(quantity) || quantity <= 0) {
      return null;
    }

    return this.adjustmentType() === 'INCREASE' ? quantity : -quantity;
  });

  // Calculate Updated Stock Preview
  readonly stockAfter = computed(() => {
    const product = this.selectedProduct();

    const adjustment = this.adjustment();

    if (!product || adjustment === null) {
      return null;
    }

    const stock = product.stockQuantity + adjustment;

    if (!Number.isSafeInteger(stock) || stock < 0) {
      return null;
    }

    return stock;
  });

  // Prevent Form Changes During Pending Request
  readonly isAdjustmentLocked = computed(
    () => this.isUpdatingStock() || this.pendingAdjustment() !== null,
  );

  // Validate Adjustment Submission
  readonly canUpdateStock = computed(() => {
    if (!this.selectedProduct() || this.isUpdatingStock()) {
      return false;
    }

    // Retry Existing Request
    if (this.pendingAdjustment()) {
      return true;
    }

    return this.adjustment() !== null && this.stockAfter() !== null;
  });

  // Component Initialization
  ngOnInit(): void {
    this.loadProducts();
  }

  // Load All Products
  loadProducts(): void {
    if (this.isLoading()) return;

    this.isLoading.set(true);

    this.error.set(null);

    this.productService
      .getProducts('all')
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

  // Search Products
  onSearch(event: Event): void {
    const input = event.target as HTMLInputElement;

    this.search.set(input.value);

    this.pageIndex.set(0);
  }

  // Filter Products By Active Status
  onStatusChange(event: Event): void {
    if (this.isLoading() || this.deletingId()) {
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
  }

  // Filter Products By Stock Availability
  onStockFilterChange(event: Event): void {
    if (this.isLoading() || this.statusFilter() === 'inactive') {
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
  }

  // Filter By Inventory Summary Card
  onSummaryFilter(filter: StockFilter): void {
    if (this.isLoading() || this.error()) {
      return;
    }

    this.statusFilter.set('active');

    this.stockFilter.set(filter);

    this.search.set('');

    this.pageIndex.set(0);
  }

  // Reset All Filters
  resetFilters(): void {
    this.search.set('');

    this.statusFilter.set('active');

    this.stockFilter.set('all');

    this.pageIndex.set(0);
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

  // Open Stock Adjustment Dialog
  openStockDialog(product: Product, template: TemplateRef<unknown>): void {
    if (this.stockDialogRef) return;

    this.selectedProduct.set(product);

    this.adjustmentType.set('INCREASE');

    this.adjustmentQuantity.set(1);

    this.adjustmentReason.set('RESTOCK');

    this.pendingAdjustment.set(null);

    this.stockError.set(null);

    const dialogRef = this.dialog.open(template, {
      width: '520px',

      maxWidth: '95vw',

      disableClose: true,
    });

    this.stockDialogRef = dialogRef;

    dialogRef
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.stockDialogRef = null;

        this.selectedProduct.set(null);

        this.stockError.set(null);
      });
  }

  // Change Adjustment Type
  changeAdjustmentType(type: StockAdjustmentType): void {
    if (this.isAdjustmentLocked()) return;

    this.adjustmentType.set(type);

    this.adjustmentReason.set(type === 'INCREASE' ? 'RESTOCK' : 'DAMAGED');

    this.stockError.set(null);
  }

  // Change Adjustment Quantity
  onQuantityChange(event: Event): void {
    if (this.isAdjustmentLocked()) return;

    const input = event.target as HTMLInputElement;

    this.adjustmentQuantity.set(Number.isNaN(input.valueAsNumber) ? null : input.valueAsNumber);

    this.stockError.set(null);
  }

  // Change Adjustment Reason
  onReasonChange(event: Event): void {
    if (this.isAdjustmentLocked()) return;

    const select = event.target as HTMLSelectElement;

    const reason = this.adjustmentReasons().find((item) => item.value === select.value);

    if (!reason) return;

    this.adjustmentReason.set(reason.value);

    this.stockError.set(null);
  }

  // Close Stock Adjustment Dialog
  closeStockDialog(): void {
    if (this.isAdjustmentLocked()) return;

    this.stockDialogRef?.close();
  }

  // Update Product Stock
  updateStock(): void {
    if (!this.canUpdateStock()) return;

    const product = this.selectedProduct();

    if (!product) return;

    const existingRequest = this.pendingAdjustment();

    let payload = existingRequest;

    // Generate Request ID Only For New Adjustment
    if (!payload) {
      const adjustment = this.adjustment();

      if (adjustment === null) return;

      payload = {
        adjustmentRequestId: crypto.randomUUID(),

        adjustment,

        reason: this.adjustmentReason(),
      };

      this.pendingAdjustment.set(payload);
    }

    this.isUpdatingStock.set(true);

    this.stockError.set(null);

    this.inventoryService
      .updateProductStock(product.productId, payload)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => this.isUpdatingStock.set(false)),
      )
      .subscribe({
        next: (response) => {
          // Reset Successful Request
          this.pendingAdjustment.set(null);

          this.stockDialogRef?.close();

          // Show Success Message
          this.snackBar.open(response.message, 'Close', {
            duration: 3000,
          });

          // Fetch Latest Product Stock
          this.loadProducts();
        },

        error: (error: unknown) => {
          const message = this.getErrorMessage(error, 'Unable to update product stock.');

          // Definitive Rejection From Backend
          const rejected =
            error instanceof HttpErrorResponse &&
            (error.status === 409 ||
              (!existingRequest && [400, 401, 403, 404, 422].includes(error.status)));

          if (rejected) {
            this.pendingAdjustment.set(null);

            // Update Stock If Backend Provides It
            const availableQuantity = error.error?.availableQuantity;

            if (Number.isSafeInteger(availableQuantity) && availableQuantity >= 0) {
              this.selectedProduct.set({
                ...product,

                stockQuantity: availableQuantity,
              });
            }

            this.stockError.set(message);

            this.loadProducts();

            return;
          }

          // Unknown Result: Preserve Request ID
          this.stockError.set(
            `${message} Retry the same request to avoid duplicate stock adjustment.`,
          );
        },
      });
  }

  // Deactivate Product (Soft Delete)
  deleteProduct(product: Product): void {
    if (this.deletingId() || !product.isActive) {
      return;
    }

    const confirmed = window.confirm(`Are you sure you want to deactivate "${product.title}"?`);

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
          // Update Product Active Status
          this.products.update((products) =>
            products.map((item) =>
              item.productId === product.productId
                ? {
                    ...item,

                    isActive: false,
                  }
                : item,
            ),
          );

          // Adjust Pagination
          const lastPage = Math.max(
            0,

            Math.ceil(this.filteredProducts().length / this.pageSize()) - 1,
          );

          this.pageIndex.update((page) => Math.min(page, lastPage));

          // Show Success Message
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

  // Extract API Error
  private getErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return error instanceof Error ? error.message : fallback;
  }
}
