import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  OnInit,
  signal,
} from '@angular/core';

import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { DashboardService } from '../../services/dashboard';
import { DashboardAnalytics } from '../../models/dashboard.model';

@Component({
  selector: 'app-dashboard',

  imports: [CurrencyPipe, DatePipe, RouterLink, MatIconModule],

  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Dashboard implements OnInit {
  readonly dashboard = signal<DashboardAnalytics | null>(null);

  readonly isLoading = signal(false);

  readonly error = signal<string | null>(null);

  private readonly statusColors: Record<string, string> = {
    PLACED: '#d97706',
    CONFIRMED: '#2563eb',
    PROCESSING: '#7c3aed',
    SHIPPED: '#0891b2',
    OUT_FOR_DELIVERY: '#ea580c',
    DELIVERED: '#059669',
    CANCELLED: '#dc2626',
  };

  constructor(
    private readonly dashboardService: DashboardService,
    private readonly destroyRef: DestroyRef,
  ) {}

  // Summary Cards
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
        },

        error: (error) => {
          this.error.set(error?.error?.message || error?.message || 'Unable to load dashboard.');
        },
      });
  }

  // Calculate Revenue Bar Height
  getRevenueHeight(revenueInPaise: number): number {
    return (revenueInPaise / this.maxRevenue()) * 100;
  }

  getStatusColor(status?: string | null): string {
    return this.statusColors[status ?? ''] || '#64748b';
  }

  formatStatus(status?: string | null): string {
    if (!status) {
      return 'Unknown';
    }

    return status
      .toLowerCase()
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (char) => char.toUpperCase());
  }
}
