import { Component, DestroyRef, signal } from '@angular/core';

import { CurrencyPipe, DatePipe, TitleCasePipe } from '@angular/common';

import { ActivatedRoute, RouterLink } from '@angular/router';

import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { MatIconModule } from '@angular/material/icon';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { BehaviorSubject, catchError, combineLatest, finalize, of, switchMap } from 'rxjs';

import { OrderService } from '@features/orders/services/order';

import { OrderResponse, OrderStatus } from '@features/orders/models/order.model';

type OrderDetailsModel = NonNullable<OrderResponse['order']>;

@Component({
  selector: 'app-order-details',
  imports: [CurrencyPipe, DatePipe, TitleCasePipe, RouterLink, ReactiveFormsModule, MatIconModule],
  templateUrl: './order-details.html',
  styleUrl: './order-details.css',
})
export class OrderDetails {
  readonly order = signal<OrderDetailsModel | null>(null);

  readonly isLoading = signal(true);

  readonly isUpdating = signal(false);

  readonly error = signal<string | null>(null);

  readonly updateError = signal<string | null>(null);

  readonly successMessage = signal<string | null>(null);

  readonly statusControl = new FormControl<OrderStatus | ''>('', {
    nonNullable: true,
  });

  private readonly refresh$ = new BehaviorSubject<void>(undefined);

  constructor(
    private readonly orderService: OrderService,
    private readonly route: ActivatedRoute,
    private readonly destroyRef: DestroyRef,
  ) {
    this.initializeOrder();
  }

  // Fetch Order Details
  private initializeOrder(): void {
    combineLatest([this.route.paramMap, this.refresh$])
      .pipe(
        switchMap(([params]) => {
          const orderId = params.get('orderId');

          this.isLoading.set(true);
          this.error.set(null);

          if (!orderId) {
            this.error.set('Invalid order ID.');

            return of(null);
          }

          return this.orderService.getOrder(orderId).pipe(
            catchError((error) => {
              this.error.set(
                error?.error?.message || error?.message || 'Unable to load order details.',
              );

              return of(null);
            }),
          );
        }),

        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((order) => {
        this.isLoading.set(false);

        this.order.set(order);

        if (order) {
          this.statusControl.reset('');
        }
      });
  }

  // Refresh Order
  loadOrder(): void {
    this.refresh$.next();
  }

  // Update Order Status
  updateStatus(): void {
    const order = this.order();
    const status = this.statusControl.value;

    if (!order || !status || this.isUpdating() || !order.allowedNextStatuses?.includes(status)) {
      return;
    }

    this.isUpdating.set(true);
    this.updateError.set(null);
    this.successMessage.set(null);

    this.orderService
      .updateOrderStatus(order.orderId, status)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isUpdating.set(false);
        }),
      )
      .subscribe({
        next: (response) => {
          if (this.route.snapshot.paramMap.get('orderId') !== order.orderId) {
            return;
          }

          this.successMessage.set(response.message);

          this.loadOrder();
        },

        error: (error) => {
          this.updateError.set(
            error?.error?.message || error?.message || 'Unable to update order status.',
          );
        },
      });
  }
}
