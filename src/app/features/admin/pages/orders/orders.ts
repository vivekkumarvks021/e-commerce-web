import { Component, DestroyRef, signal } from '@angular/core';

import { CurrencyPipe, DatePipe, NgClass, TitleCasePipe } from '@angular/common';

import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { RouterLink } from '@angular/router';

import { MatIconModule } from '@angular/material/icon';

import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  BehaviorSubject,
  catchError,
  debounceTime,
  distinctUntilChanged,
  map,
  of,
  switchMap,
} from 'rxjs';

import { OrderService } from '@features/orders/services/order';

import {
  AdminOrderListItem,
  AdminOrdersQuery,
  OrderPagination,
  OrderStatus,
} from '@features/orders/models/order.model';

@Component({
  selector: 'app-orders',
  imports: [
    CurrencyPipe,
    DatePipe,
    NgClass,
    TitleCasePipe,
    ReactiveFormsModule,
    RouterLink,
    MatIconModule,
    MatPaginatorModule,
  ],
  templateUrl: './orders.html',
  styleUrl: './orders.css',
})
export class Orders {
  readonly orders = signal<AdminOrderListItem[]>([]);

  readonly isLoading = signal(true);

  readonly error = signal<string | null>(null);

  readonly pagination = signal<OrderPagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  readonly searchControl = new FormControl('', {
    nonNullable: true,
  });

  readonly statusControl = new FormControl<OrderStatus | ''>('', {
    nonNullable: true,
  });

  readonly statuses: OrderStatus[] = [
    'PLACED',
    'CONFIRMED',
    'SHIPPED',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'CANCELLED',
  ];

  private readonly query$ = new BehaviorSubject<AdminOrdersQuery>({
    page: 1,
    limit: 10,
    search: '',
    status: '',
  });

  constructor(
    private readonly orderService: OrderService,
    private readonly destroyRef: DestroyRef,
  ) {
    this.initializeOrders();
    this.initializeFilters();
  }

  // Fetch Orders
  private initializeOrders(): void {
    this.query$
      .pipe(
        switchMap((query) => {
          this.isLoading.set(true);
          this.error.set(null);

          return this.orderService.getAdminOrders(query).pipe(
            catchError((error) => {
              this.error.set(error?.error?.message || 'Unable to load orders.');

              return of(null);
            }),
          );
        }),

        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((response) => {
        this.isLoading.set(false);

        if (!response) {
          this.orders.set([]);
          return;
        }

        if (!response.success) {
          this.orders.set([]);
          this.error.set('Unable to load orders.');
          return;
        }

        this.orders.set(response.orders);
        this.pagination.set(response.pagination);
      });
  }

  // Initialize Search & Status Filters
  private initializeFilters(): void {
    this.searchControl.valueChanges
      .pipe(
        map((search) => search.trim()),
        debounceTime(350),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((search) => {
        if (search !== this.query$.value.search) {
          this.updateQuery({
            search,
            page: 1,
          });
        }
      });

    this.statusControl.valueChanges
      .pipe(distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((status) => {
        this.updateQuery({
          status,
          page: 1,
        });
      });
  }

  // Update API Query
  private updateQuery(query: Partial<AdminOrdersQuery>): void {
    this.query$.next({
      ...this.query$.value,
      ...query,
    });
  }

  // Pagination
  onPageChange(event: PageEvent): void {
    this.updateQuery({
      page: event.pageIndex + 1,
      limit: event.pageSize,
    });
  }

  // Refresh Orders
  loadOrders(): void {
    this.query$.next({
      ...this.query$.value,
    });
  }

  // Reset Filters
  resetFilters(): void {
    this.searchControl.setValue('');

    this.statusControl.setValue('', {
      emitEvent: false,
    });

    this.updateQuery({
      search: '',
      status: '',
      page: 1,
    });
  }

  // Order Status Colors
  getStatusClass(status: string): string {
    switch (status) {
      case 'PLACED':
        return 'bg-amber-100 text-amber-700';

      case 'CONFIRMED':
        return 'bg-blue-100 text-blue-700';

      case 'PROCESSING':
        return 'bg-violet-100 text-violet-700';

      case 'SHIPPED':
        return 'bg-cyan-100 text-cyan-700';

      case 'OUT_FOR_DELIVERY':
        return 'bg-orange-100 text-orange-700';

      case 'DELIVERED':
        return 'bg-emerald-100 text-emerald-700';

      case 'CANCELLED':
        return 'bg-red-100 text-red-700';

      default:
        return 'bg-slate-100 text-slate-600';
    }
  }
}
