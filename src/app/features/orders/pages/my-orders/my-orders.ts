import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';

import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';

import { MatIconModule } from '@angular/material/icon';

import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';

import { finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { environment } from '@env/environment';

import { OrderService } from '../../services/order';
import { Order, OrderStatus } from '../../models/order.model';

@Component({
  selector: 'app-my-orders',
  imports: [RouterLink, CurrencyPipe, DatePipe, MatIconModule, MatPaginatorModule],
  templateUrl: './my-orders.html',
})
export class MyOrders implements OnInit {
  private readonly orderService = inject(OrderService);
  private readonly destroyRef = inject(DestroyRef);

  readonly orders = signal<Order[]>([]);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);

  // Pagination
  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);
  readonly totalOrders = signal(0);

  readonly statusClasses: Record<OrderStatus, string> = {
    PLACED: 'bg-amber-100 text-amber-700',

    CONFIRMED: 'bg-blue-100 text-blue-700',

    PROCESSING: 'bg-violet-100 text-violet-700',

    SHIPPED: 'bg-cyan-100 text-cyan-700',

    OUT_FOR_DELIVERY: 'bg-orange-100 text-orange-700',

    DELIVERED: 'bg-emerald-100 text-emerald-700',

    CANCELLED: 'bg-red-100 text-red-700',
  };

  ngOnInit(): void {
    this.loadOrders();
  }

  loadOrders(): void {
    if (this.isLoading()) return;

    this.isLoading.set(true);
    this.error.set(null);

    this.orderService
      .getMyOrders(this.pageIndex() + 1, this.pageSize())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: (response) => {
          this.orders.set(response.orders);

          this.totalOrders.set(response.pagination.total);
        },

        error: () => {
          this.error.set('Unable to load your orders.');
        },
      });
  }

  onPageChange(event: PageEvent): void {
    if (this.isLoading()) return;

    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);

    this.loadOrders();
  }

  getImageUrl(image: string): string {
    return `${environment.apiUrl.replace(/\/$/, '')}/${image.replace(/^\/+/, '')}`;
  }
}
