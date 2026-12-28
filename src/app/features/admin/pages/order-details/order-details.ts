import { Component, DestroyRef, signal, TemplateRef } from '@angular/core';

import { CurrencyPipe, DatePipe, TitleCasePipe } from '@angular/common';

import { ActivatedRoute, RouterLink } from '@angular/router';

import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { BehaviorSubject, catchError, combineLatest, finalize, of, switchMap, filter } from 'rxjs';

import { OrderService } from '@features/orders/services/order';

import { OrderResponse, OrderStatus } from '@features/orders/models/order.model';

import { OrderTracking } from '@shared/components/order-tracking/order-tracking';

import { OrderPriceSummary } from '@shared/components/order-price-summary/order-price-summary';

type OrderDetailsModel = NonNullable<OrderResponse['order']>;

@Component({
  selector: 'app-order-details',

  imports: [
    CurrencyPipe,
    DatePipe,
    TitleCasePipe,
    RouterLink,
    ReactiveFormsModule,
    MatIconModule,
    OrderTracking,
    OrderPriceSummary,
    MatDialogModule,
    MatButtonModule,
  ],

  templateUrl: './order-details.html',

  styleUrl: './order-details.css',
})
export class OrderDetails {
  // Order State
  readonly order = signal<OrderDetailsModel | null>(null);

  readonly isLoading = signal(true);

  readonly isUpdating = signal(false);

  // Error & Success State
  readonly error = signal<string | null>(null);

  readonly updateError = signal<string | null>(null);

  readonly successMessage = signal<string | null>(null);

  // Order Status Control
  readonly statusControl = new FormControl<OrderStatus | ''>('', {
    nonNullable: true,
  });

  // Payment State
  readonly isConfirmingPayment = signal(false);

  readonly paymentError = signal<string | null>(null);

  readonly paymentMessage = signal<string | null>(null);

  // Refresh Order
  private readonly refresh$ = new BehaviorSubject<void>(undefined);

  // Shipment Form
  readonly shipmentForm = new FormGroup({
    courierName: new FormControl('', {
      nonNullable: true,

      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(100)],
    }),

    trackingNumber: new FormControl('', {
      nonNullable: true,

      validators: [Validators.required, Validators.maxLength(150)],
    }),

    estimatedDeliveryDate: new FormControl('', {
      nonNullable: true,

      validators: [Validators.required],
    }),
  });

  constructor(
    private readonly orderService: OrderService,
    private readonly route: ActivatedRoute,
    private readonly destroyRef: DestroyRef,
    private readonly dialog: MatDialog,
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

    // Validate Shipment Information
    if (status === 'SHIPPED' && this.shipmentForm.invalid) {
      this.shipmentForm.markAllAsTouched();

      return;
    }

    const shipment = status === 'SHIPPED' ? this.shipmentForm.getRawValue() : undefined;

    this.isUpdating.set(true);

    this.updateError.set(null);

    this.successMessage.set(null);

    this.orderService
      .updateOrderStatus(order.orderId, status, shipment)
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

          this.shipmentForm.reset();

          this.loadOrder();
        },

        error: (error) => {
          this.updateError.set(
            error?.error?.message || error?.message || 'Unable to update order status.',
          );
        },
      });
  }

  // Open Payment Confirmation Dialog
  openPaymentDialog(template: TemplateRef<unknown>): void {
    const order = this.order();

    if (!order?.canConfirmPayment || this.isConfirmingPayment()) {
      return;
    }

    this.paymentError.set(null);

    this.paymentMessage.set(null);

    const dialogRef = this.dialog.open(template, {
      width: '460px',

      maxWidth: '95vw',

      disableClose: true,
    });

    dialogRef
      .afterClosed()
      .pipe(
        filter((confirmed) => confirmed === true && this.order()?.orderId === order.orderId),

        switchMap(() => {
          this.isConfirmingPayment.set(true);

          return this.orderService.confirmPayment(order.orderId);
        }),

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isConfirmingPayment.set(false);
        }),
      )
      .subscribe({
        next: (response) => {
          if (this.order()?.orderId !== order.orderId) {
            return;
          }

          this.order.set(response.order);

          this.paymentMessage.set(response.message || 'Payment confirmed successfully.');
        },

        error: (error) => {
          this.paymentError.set(
            error?.error?.message || error?.message || 'Unable to confirm payment.',
          );
        },
      });
  }
}
