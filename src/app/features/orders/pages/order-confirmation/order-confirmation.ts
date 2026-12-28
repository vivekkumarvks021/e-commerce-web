import { Component, DestroyRef, inject, OnInit, signal, TemplateRef } from '@angular/core';

import { CurrencyPipe, DatePipe, TitleCasePipe } from '@angular/common';

import { ActivatedRoute, RouterLink } from '@angular/router';

import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { filter, switchMap, finalize } from 'rxjs';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { OrderService } from '../../services/order';

import { Order } from '../../models/order.model';

import { OrderTracking } from '@shared/components/order-tracking/order-tracking';

import { OrderPriceSummary } from '@shared/components/order-price-summary/order-price-summary';

@Component({
  selector: 'app-order-confirmation',

  imports: [
    CurrencyPipe,
    DatePipe,
    TitleCasePipe,
    RouterLink,
    MatIconModule,
    OrderTracking,
    OrderPriceSummary,
    MatDialogModule,
  ],

  templateUrl: './order-confirmation.html',
})
export class OrderConfirmation implements OnInit {
  private readonly route = inject(ActivatedRoute);

  private readonly orderService = inject(OrderService);

  private readonly destroyRef = inject(DestroyRef);

  private readonly dialog = inject(MatDialog);

  // Route Information
  readonly orderId = this.route.snapshot.paramMap.get('orderId');

  readonly isDetailsMode = this.route.snapshot.data['mode'] === 'details';

  // Order State
  readonly order = signal<Order | null>(null);

  readonly isLoading = signal(false);

  readonly error = signal<string | null>(null);

  // Cancellation State
  readonly isCancelling = signal(false);

  readonly cancellationError = signal<string | null>(null);

  readonly cancellationMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.loadOrder();
  }

  // Load Order Details
  loadOrder(): void {
    if (this.isLoading()) {
      return;
    }

    if (!this.orderId) {
      this.error.set('Invalid order ID.');

      return;
    }

    this.isLoading.set(true);

    this.error.set(null);

    this.orderService
      .getOrder(this.orderId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isLoading.set(false);
        }),
      )
      .subscribe({
        next: (order) => {
          this.order.set(order);
        },

        error: (error) => {
          this.error.set(
            error?.error?.message || error?.message || 'Unable to load order details.',
          );
        },
      });
  }

  // Open Cancel Order Dialog
  openCancelDialog(template: TemplateRef<unknown>): void {
    const order = this.order();

    if (!order?.canCancel || this.isCancelling()) {
      return;
    }

    const dialogRef = this.dialog.open(template, {
      width: '420px',

      maxWidth: '95vw',
    });

    dialogRef
      .afterClosed()
      .pipe(
        filter(
          (confirmed) =>
            confirmed === true &&
            !!this.order()?.canCancel &&
            !this.isCancelling() &&
            this.order()?.orderId === order.orderId,
        ),

        switchMap(() => {
          this.isCancelling.set(true);

          this.cancellationError.set(null);

          this.cancellationMessage.set(null);

          return this.orderService.cancelOrder(order.orderId).pipe(
            finalize(() => {
              this.isCancelling.set(false);
            }),
          );
        }),

        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (response) => {
          this.cancellationMessage.set(response.message || 'Order cancelled successfully.');

          this.loadOrder();
        },

        error: (error) => {
          this.cancellationError.set(
            error?.error?.message || error?.message || 'Unable to cancel order.',
          );
        },
      });
  }
}
