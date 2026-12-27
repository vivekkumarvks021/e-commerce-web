import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';

import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';

import { ActivatedRoute, RouterLink } from '@angular/router';

import { MatIconModule } from '@angular/material/icon';

import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { ProductService } from '@features/products/services/product';

import {
  StockLedgerEntry,
  StockHistoryResponse,
  StockMovementType,
  StockAdjustmentReason,
} from '@features/products/models/product.model';

@Component({
  selector: 'app-stock-history',
  imports: [RouterLink, DatePipe, MatIconModule, MatPaginatorModule],
  templateUrl: './stock-history.html',
})
export class StockHistory implements OnInit {
  private readonly route = inject(ActivatedRoute);

  private readonly productService = inject(ProductService);

  private readonly destroyRef = inject(DestroyRef);

  // Product ID
  readonly productId = this.route.snapshot.paramMap.get('productId');

  // Product & Stock History State
  readonly product = signal<StockHistoryResponse['product'] | null>(null);

  readonly movements = signal<StockLedgerEntry[]>([]);

  // Loading & Error State
  readonly isLoading = signal(false);

  readonly error = signal<string | null>(null);

  // Pagination State
  readonly pageIndex = signal(0);

  readonly pageSize = signal(10);

  readonly totalRecords = signal(0);

  // Movement Type Filter
  readonly movementType = signal<StockMovementType | ''>('');

  readonly movementTypes: {
    value: StockMovementType;
    label: string;
  }[] = [
    {
      value: 'INITIAL_STOCK',
      label: 'Initial Stock',
    },
    {
      value: 'ADMIN_ADJUSTMENT',
      label: 'Admin Adjustment',
    },
    {
      value: 'ORDER_PLACED',
      label: 'Order Placed',
    },
    {
      value: 'ORDER_CANCELLED',
      label: 'Order Cancelled',
    },
  ];

  // Display Labels
  readonly movementLabels: Record<StockMovementType, string> = {
    INITIAL_STOCK: 'Initial Stock',

    ADMIN_ADJUSTMENT: 'Admin Adjustment',

    ORDER_PLACED: 'Order Placed',

    ORDER_CANCELLED: 'Order Cancelled',
  };

  // Movement Badge Classes
  readonly movementClasses: Record<StockMovementType, string> = {
    INITIAL_STOCK: 'bg-indigo-100 text-indigo-700',

    ADMIN_ADJUSTMENT: 'bg-violet-100 text-violet-700',

    ORDER_PLACED: 'bg-blue-100 text-blue-700',

    ORDER_CANCELLED: 'bg-amber-100 text-amber-700',
  };

  // Adjustment Reason Labels
  readonly reasonLabels: Record<StockAdjustmentReason, string> = {
    RESTOCK: 'New Stock Received',

    DAMAGED: 'Damaged Products',

    EXPIRED: 'Expired Products',

    LOST: 'Lost Products',

    CORRECTION: 'Inventory Correction',
  };

  ngOnInit(): void {
    this.loadStockHistory();
  }

  // Load Product Stock History
  loadStockHistory(): void {
    if (this.isLoading()) return;

    if (!this.productId) {
      this.error.set('Product ID is missing.');

      return;
    }

    this.isLoading.set(true);

    this.error.set(null);

    const movementType = this.movementType();

    this.productService
      .getStockHistory(this.productId, {
        page: this.pageIndex() + 1,

        limit: this.pageSize(),

        ...(movementType ? { movementType } : {}),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: (response) => {
          this.product.set(response.product);

          this.movements.set(response.movements);

          this.totalRecords.set(response.pagination.total);
        },

        error: (error: unknown) => {
          this.error.set(this.getErrorMessage(error));
        },
      });
  }

  // Filter By Movement Type
  onMovementTypeChange(event: Event): void {
    if (this.isLoading()) return;

    const select = event.target as HTMLSelectElement;

    const value = select.value;

    if (value === '') {
      this.movementType.set('');
    } else {
      const movement = this.movementTypes.find((item) => item.value === value);

      if (!movement) return;

      this.movementType.set(movement.value);
    }

    this.pageIndex.set(0);

    this.loadStockHistory();
  }

  // Pagination
  onPageChange(event: PageEvent): void {
    if (this.isLoading()) return;

    this.pageIndex.set(event.pageIndex);

    this.pageSize.set(event.pageSize);

    this.loadStockHistory();
  }

  // Reset Filters
  resetFilters(): void {
    if (this.isLoading()) return;

    this.movementType.set('');

    this.pageIndex.set(0);

    this.loadStockHistory();
  }

  // Extract API Error
  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return error instanceof Error ? error.message : 'Unable to load stock history.';
  }
}
