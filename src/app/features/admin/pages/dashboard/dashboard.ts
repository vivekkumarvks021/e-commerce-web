import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  OnInit,
  signal,
} from '@angular/core';
import { inject } from '@angular/core';

import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

import {
  StockAdjustmentDialog,
  StockAdjustmentDialogData,
} from '../../components/stock-adjustment-dialog/stock-adjustment-dialog';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';

import { MatIconModule } from '@angular/material/icon';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { DashboardService } from '../../services/dashboard';

import { DashboardAnalytics } from '../../models/dashboard.model';

import type { StockMovementType } from '@features/products/models/product.model';

import { getProductImageUrl } from '@features/products/utils/product-image.util';

// Inventory Card Stock Filter
type DashboardStockFilter = 'all' | 'in-stock' | 'low-stock' | 'out-of-stock';

// Inventory Summary Card
interface DashboardInventoryCard {
  label: string;
  value: number;
  icon: string;
  iconClass: string;
  cardClass: string;
  valueClass: string;
  stockFilter: DashboardStockFilter;
}

@Component({
  selector: 'app-dashboard',

  imports: [CurrencyPipe, DatePipe, RouterLink, MatIconModule, MatDialogModule],

  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Dashboard implements OnInit {
  readonly dashboard = signal<DashboardAnalytics | null>(null);
  private readonly dialog = inject(MatDialog);

  private stockDialogRef: MatDialogRef<StockAdjustmentDialog, boolean> | null = null;
  readonly isLoading = signal(false);

  readonly error = signal<string | null>(null);

  private readonly failedImages = signal<string[]>([]);

  private readonly statusColors: Record<string, string> = {
    PLACED: '#d97706',
    CONFIRMED: '#2563eb',
    PROCESSING: '#7c3aed',
    SHIPPED: '#0891b2',
    OUT_FOR_DELIVERY: '#ea580c',
    DELIVERED: '#059669',
    CANCELLED: '#dc2626',
  };

  private readonly movementLabels: Record<StockMovementType, string> = {
    INITIAL_STOCK: 'Initial Stock',
    ADMIN_ADJUSTMENT: 'Stock Adjustment',
    ORDER_PLACED: 'Order Placed',
    ORDER_CANCELLED: 'Order Cancelled',
  };

  constructor(
    private readonly dashboardService: DashboardService,
    private readonly destroyRef: DestroyRef,
  ) {}

  // Dashboard Summary Cards
  readonly summaryCards = computed(() => {
    const summary = this.dashboard()?.summary;

    if (!summary) {
      return [];
    }

    return [
      {
        label: 'Total Revenue',
        value: summary.totalRevenueInPaise / 100,
        icon: 'currency_rupee',
        isCurrency: true,
        iconClass: 'bg-emerald-100 text-emerald-600',
      },
      {
        label: 'Total Orders',
        value: summary.totalOrders,
        icon: 'receipt_long',
        isCurrency: false,
        iconClass: 'bg-violet-100 text-violet-600',
      },
      {
        label: 'Total Products',
        value: summary.totalProducts,
        icon: 'inventory_2',
        isCurrency: false,
        iconClass: 'bg-blue-100 text-blue-600',
      },
      {
        label: 'Ordering Customers',
        value: summary.totalCustomers,
        icon: 'groups',
        isCurrency: false,
        iconClass: 'bg-orange-100 text-orange-600',
      },
      {
        label: 'Delivered Orders',
        value: summary.deliveredOrders,
        icon: 'local_shipping',
        isCurrency: false,
        iconClass: 'bg-teal-100 text-teal-600',
      },
      {
        label: 'Paid Orders',
        value: summary.paidOrders,
        icon: 'verified',
        isCurrency: false,
        iconClass: 'bg-green-100 text-green-600',
      },
      {
        label: 'Pending Collection',
        value: summary.pendingCollectionInPaise / 100,
        icon: 'account_balance_wallet',
        isCurrency: true,
        iconClass: 'bg-amber-100 text-amber-600',
      },
      {
        label: 'Cancelled Orders',
        value: summary.cancelledOrders,
        icon: 'cancel',
        isCurrency: false,
        iconClass: 'bg-red-100 text-red-600',
      },
    ];
  });

  // Inventory Analytics
  readonly inventory = computed(() => this.dashboard()?.inventory ?? null);

  // Inventory Summary Cards With Navigation Filters
  readonly inventoryCards = computed<DashboardInventoryCard[]>(() => {
    const summary = this.inventory()?.summary;

    if (!summary) {
      return [];
    }

    return [
      {
        label: 'Active Products',
        value: summary.activeProducts,
        icon: 'inventory_2',
        iconClass: 'bg-violet-100 text-violet-600',
        cardClass: 'border-violet-100 bg-violet-50/50',
        valueClass: 'text-violet-800',
        stockFilter: 'all',
      },
      {
        label: 'Healthy Stock',
        value: summary.inStockProducts,
        icon: 'check_circle',
        iconClass: 'bg-emerald-100 text-emerald-600',
        cardClass: 'border-emerald-100 bg-emerald-50/50',
        valueClass: 'text-emerald-700',
        stockFilter: 'in-stock',
      },
      {
        label: 'Low Stock',
        value: summary.lowStockProducts,
        icon: 'warning_amber',
        iconClass: 'bg-amber-100 text-amber-600',
        cardClass: 'border-amber-200 bg-amber-50/50',
        valueClass: 'text-amber-700',
        stockFilter: 'low-stock',
      },
      {
        label: 'Out of Stock',
        value: summary.outOfStockProducts,
        icon: 'remove_shopping_cart',
        iconClass: 'bg-red-100 text-red-600',
        cardClass: 'border-red-100 bg-red-50/50',
        valueClass: 'text-red-700',
        stockFilter: 'out-of-stock',
      },
    ];
  });

  // Stock Alerts
  readonly stockAlerts = computed(() => this.inventory()?.alerts ?? []);

  // Recent Stock Movements
  readonly recentStockMovements = computed(() => this.inventory()?.recentMovements ?? []);

  // Maximum Revenue For Bar Chart
  readonly maxRevenue = computed(() =>
    Math.max(1, ...(this.dashboard()?.dailyRevenue ?? []).map((item) => item.revenueInPaise)),
  );

  // Last 7 Days Revenue
  readonly weeklyRevenue = computed(() =>
    (this.dashboard()?.dailyRevenue ?? []).reduce((total, item) => total + item.revenueInPaise, 0),
  );

  // Order Status Legend
  readonly statusLegend = computed(() =>
    (this.dashboard()?.ordersByStatus ?? []).map((item) => ({
      ...item,

      label: this.formatStatus(item.status),

      color: this.getStatusColor(item.status),
    })),
  );

  // Dynamic Doughnut Chart
  readonly statusGradient = computed(() => {
    const statuses = this.statusLegend();

    const total = statuses.reduce((sum, item) => sum + item.count, 0);

    if (!total) {
      return '#e2e8f0';
    }

    let start = 0;

    const segments: string[] = [];

    for (const item of statuses) {
      if (!item.count) {
        continue;
      }

      const end = start + (item.count / total) * 100;

      segments.push(`${item.color} ${start}% ${end}%`);

      start = end;
    }

    return `conic-gradient(${segments.join(', ')})`;
  });

  ngOnInit(): void {
    this.loadDashboard();
  }

  // Load Dashboard Analytics
  loadDashboard(): void {
    if (this.isLoading()) {
      return;
    }

    this.isLoading.set(true);
    this.error.set(null);

    this.dashboardService
      .getDashboardAnalytics()
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isLoading.set(false);
        }),
      )
      .subscribe({
        next: (dashboard) => {
          this.dashboard.set(dashboard);

          this.failedImages.set([]);
        },

        error: (error: unknown) => {
          this.error.set(this.getErrorMessage(error, 'Unable to load dashboard.'));
        },
      });
  }

  // Calculate Revenue Bar Height
  getRevenueHeight(revenueInPaise: number): number {
    return (revenueInPaise / this.maxRevenue()) * 100;
  }

  // Order Status Color
  getStatusColor(status?: string | null): string {
    return this.statusColors[status ?? ''] || '#64748b';
  }

  // Format Status
  formatStatus(status?: string | null): string {
    if (!status) {
      return 'Unknown';
    }

    return status
      .toLowerCase()
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (char) => char.toUpperCase());
  }

  // Stock Movement Label
  getMovementLabel(movementType: StockMovementType): string {
    return this.movementLabels[movementType] ?? this.formatStatus(movementType);
  }

  // Product Image URL
  getImageUrl(image?: string): string {
    return getProductImageUrl(image);
  }

  // Check Product Image Visibility
  showImage(imageUrl: string): boolean {
    return !!imageUrl && !this.failedImages().includes(imageUrl);
  }

  // Handle Image Loading Error
  onImageError(imageUrl: string): void {
    this.failedImages.update((images) =>
      images.includes(imageUrl) ? images : [...images, imageUrl],
    );
  }

  // Handle API Errors
  private getErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return error instanceof Error ? error.message : fallback;
  }

  // Open Restock Dialog Directly From Dashboard
  openRestockDialog(productId: string): void {
    if (this.stockDialogRef || this.isLoading()) {
      return;
    }

    const dialogRef = this.dialog.open<StockAdjustmentDialog, StockAdjustmentDialogData, boolean>(
      StockAdjustmentDialog,
      {
        width: '520px',

        maxWidth: '95vw',

        disableClose: true,

        data: {
          productId,

          activeOnly: true,
        },
      },
    );

    this.stockDialogRef = dialogRef;

    dialogRef
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((updated) => {
        this.stockDialogRef = null;

        if (updated === true) {
          this.loadDashboard();
        }
      });
  }
}
