import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';

import type { TemplateRef } from '@angular/core';

import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';

import { HttpErrorResponse } from '@angular/common/http';

import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { MatIconModule } from '@angular/material/icon';

import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';

import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { catchError, debounceTime, finalize, map, of, Subject, switchMap } from 'rxjs';

import { CouponService } from '@features/coupons/services/coupon.service';

import type {
  Coupon,
  CouponQuery,
  CouponResponse,
  CouponStatus,
  CouponStatusFilter,
  CouponSummary,
} from '@features/coupons/models/coupon.model';

import { CouponDialog } from '../../components/coupon-dialog/coupon-dialog';

@Component({
  selector: 'app-coupons',

  imports: [
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    ReactiveFormsModule,
    MatIconModule,
    MatDialogModule,
    MatPaginatorModule,
    MatSnackBarModule,
  ],

  templateUrl: './coupons.html',
  styleUrl: './coupons.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Coupons implements OnInit {
  private readonly couponService = inject(CouponService);

  private readonly dialog = inject(MatDialog);

  private readonly snackBar = inject(MatSnackBar);

  private readonly destroyRef = inject(DestroyRef);

  private readonly requests$ = new Subject<CouponQuery>();

  private readonly summaryRequests$ = new Subject<void>();

  // Coupon Summary State
  readonly summary = signal<CouponSummary | null>(null);

  readonly isLoadingSummary = signal(false);

  readonly summaryError = signal<string | null>(null);

  // Coupon List State
  readonly coupons = signal<Coupon[]>([]);

  readonly isLoading = signal(false);

  readonly error = signal<string | null>(null);

  readonly updatingId = signal<string | null>(null);

  // Filter State
  readonly search = signal('');

  readonly statusFilter = signal<CouponStatusFilter>('all');

  readonly searchControl = new FormControl('', {
    nonNullable: true,
  });

  // Pagination State
  readonly pageIndex = signal(0);

  readonly pageSize = signal(10);

  readonly total = signal(0);

  // Coupon Summary Cards
  readonly summaryCards = computed(() => {
    const summary = this.summary();

    return [
      {
        label: 'Total Coupons',

        value: summary?.totalCoupons ?? null,

        icon: 'confirmation_number',

        iconClass: 'bg-violet-100 text-violet-600',
      },

      {
        label: 'Active Coupons',

        value: summary?.activeCoupons ?? null,

        icon: 'check_circle',

        iconClass: 'bg-emerald-100 text-emerald-600',
      },

      {
        label: 'Total Redemptions',

        value: summary?.totalRedemptions ?? null,

        icon: 'shopping_bag',

        iconClass: 'bg-amber-100 text-amber-600',
      },
    ];
  });

  readonly statusOptions: {
    label: string;
    value: CouponStatusFilter;
  }[] = [
    { label: 'All Statuses', value: 'all' },

    { label: 'Active', value: 'active' },

    { label: 'Inactive', value: 'inactive' },

    { label: 'Scheduled', value: 'scheduled' },

    { label: 'Expired', value: 'expired' },

    { label: 'Exhausted', value: 'exhausted' },
  ];

  private readonly statusClasses: Record<CouponStatus, string> = {
    ACTIVE: 'bg-emerald-50 text-emerald-700',

    INACTIVE: 'bg-slate-100 text-slate-600',

    SCHEDULED: 'bg-blue-50 text-blue-700',

    EXPIRED: 'bg-red-50 text-red-600',

    EXHAUSTED: 'bg-amber-50 text-amber-700',
  };

  ngOnInit(): void {
    this.initializeCouponLoading();

    this.initializeSummaryLoading();

    this.initializeSearch();

    this.refresh();
  }

  // Initialize Summary Requests
  private initializeSummaryLoading(): void {
    this.summaryRequests$
      .pipe(
        switchMap(() => {
          this.isLoadingSummary.set(true);

          this.summaryError.set(null);

          return this.couponService.getCouponSummary().pipe(
            map((summary) => ({
              success: true as const,

              summary,
            })),

            catchError((error: unknown) =>
              of({
                success: false as const,

                error: this.getErrorMessage(error, 'Unable to load coupon summary.'),
              }),
            ),
          );
        }),

        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
        this.isLoadingSummary.set(false);

        if (!result.success) {
          this.summaryError.set(result.error);
          return;
        }

        this.summary.set(result.summary);
      });
  }

  // Initialize Coupon API Requests
  private initializeCouponLoading(): void {
    this.requests$
      .pipe(
        switchMap((query) => {
          this.isLoading.set(true);

          this.error.set(null);

          return this.couponService.getCoupons(query).pipe(
            map((response) => ({
              success: true as const,

              response,
            })),

            catchError((error: unknown) =>
              of({
                success: false as const,

                error: this.getErrorMessage(error, 'Unable to load coupons.'),
              }),
            ),
          );
        }),

        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
        this.isLoading.set(false);

        if (!result.success) {
          this.error.set(result.error);
          return;
        }

        const { coupons, pagination } = result.response;

        this.total.set(pagination.total);

        const lastPageIndex = Math.max(0, pagination.totalPages - 1);

        // Handle Empty Last Page
        if (this.pageIndex() > lastPageIndex) {
          this.pageIndex.set(lastPageIndex);

          this.loadCoupons();

          return;
        }

        this.coupons.set(coupons);
      });
  }

  // Initialize Debounced Search
  private initializeSearch(): void {
    this.searchControl.valueChanges
      .pipe(
        debounceTime(300),

        map((value) => value.trim()),

        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((value) => {
        if (value === this.search()) {
          return;
        }

        this.search.set(value);

        this.pageIndex.set(0);

        this.loadCoupons();
      });
  }

  // Load Coupon Summary
  loadSummary(): void {
    this.summaryRequests$.next();
  }

  // Load Coupons
  loadCoupons(): void {
    this.requests$.next({
      page: this.pageIndex() + 1,

      limit: this.pageSize(),

      status: this.statusFilter(),

      search: this.search(),
    });
  }

  // Refresh Summary And Coupon Listing
  refresh(): void {
    this.loadSummary();

    this.loadCoupons();
  }

  // Change Status Filter
  onStatusChange(value: string): void {
    const status = this.statusOptions.find((item) => item.value === value);

    if (!status) {
      return;
    }

    this.statusFilter.set(status.value);

    this.pageIndex.set(0);

    this.loadCoupons();
  }

  // Reset Filters
  resetFilters(): void {
    this.searchControl.setValue('');

    this.search.set('');

    this.statusFilter.set('all');

    this.pageIndex.set(0);

    this.loadCoupons();
  }

  // Pagination Change
  onPageChange(event: PageEvent): void {
    if (event.pageSize !== this.pageSize()) {
      this.pageSize.set(event.pageSize);

      this.pageIndex.set(0);
    } else {
      this.pageIndex.set(event.pageIndex);
    }

    this.loadCoupons();
  }

  // Status Styling
  getStatusClass(status: CouponStatus): string {
    return this.statusClasses[status] ?? 'bg-slate-100 text-slate-600';
  }

  // Format Status
  formatStatus(status: CouponStatus): string {
    return status.charAt(0) + status.slice(1).toLowerCase();
  }

  // Coupon Usage Percentage
  getUsagePercentage(coupon: Coupon): number {
    if (!coupon.usageLimit) {
      return 0;
    }

    return Math.min(100, Math.max(0, (coupon.usedCount / coupon.usageLimit) * 100));
  }

  // Create Coupon
  createCoupon(): void {
    this.openCouponDialog(null);
  }

  // Edit Coupon
  editCoupon(coupon: Coupon): void {
    this.openCouponDialog(coupon);
  }

  // Open Coupon Dialog
  private openCouponDialog(coupon: Coupon | null): void {
    const dialogRef = this.dialog.open<CouponDialog, { coupon: Coupon | null }, CouponResponse>(
      CouponDialog,
      {
        width: '740px',

        maxWidth: '95vw',

        maxHeight: '90vh',

        autoFocus: 'first-tabbable',

        data: {
          coupon,
        },
      },
    );

    dialogRef
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((response) => {
        if (!response?.success) {
          return;
        }

        this.snackBar.open(response.message || 'Coupon saved successfully.', 'Close', {
          duration: 3000,
        });

        if (!coupon) {
          this.pageIndex.set(0);
        }

        this.refresh();
      });
  }

  // Activate Or Deactivate Confirmation
  confirmStatusChange(coupon: Coupon, template: TemplateRef<unknown>): void {
    if (this.updatingId()) {
      return;
    }

    const dialogRef = this.dialog.open(template, {
      width: '440px',

      maxWidth: '95vw',

      data: coupon,
    });

    dialogRef
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((confirmed) => {
        if (confirmed === true) {
          this.updateCouponStatus(coupon);
        }
      });
  }

  // Update Coupon Status
  private updateCouponStatus(coupon: Coupon): void {
    if (this.updatingId()) {
      return;
    }

    this.updatingId.set(coupon.couponId);

    this.couponService
      .updateCouponStatus(coupon.couponId, !coupon.isActive)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.updatingId.set(null);
        }),
      )
      .subscribe({
        next: (response) => {
          this.snackBar.open(response.message || 'Coupon status updated successfully.', 'Close', {
            duration: 3000,
          });

          this.refresh();
        },

        error: (error: unknown) => {
          this.snackBar.open(
            this.getErrorMessage(error, 'Unable to update coupon status.'),
            'Close',
            {
              duration: 4000,
            },
          );

          this.refresh();
        },
      });
  }

  // API Error Handler
  private getErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return error instanceof Error ? error.message : fallback;
  }
}
