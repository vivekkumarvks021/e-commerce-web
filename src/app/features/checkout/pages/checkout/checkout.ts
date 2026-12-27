import {
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
  TemplateRef,
  viewChild,
} from '@angular/core';

import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { CurrencyPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

import { finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { environment } from '@env/environment';

import { AuthService } from '@features/auth/services/auth.service';
import { CartFacade } from '@features/cart/services/cart.facade';
import { CartItem } from '@features/cart/models/cart.model';

import { OrderService } from '@features/orders/services/order';
import { PlaceOrderRequest } from '@features/orders/models/order.model';

@Component({
  selector: 'app-checkout',

  imports: [
    RouterLink,
    ReactiveFormsModule,
    CurrencyPipe,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatDialogModule,
  ],

  templateUrl: './checkout.html',
  styleUrl: './checkout.css',
})
export class Checkout {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly cartFacade = inject(CartFacade);
  private readonly orderService = inject(OrderService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = inject(MatDialog);

  private readonly stockConflictDialog =
    viewChild.required<TemplateRef<unknown>>('stockConflictDialog');

  private stockDialogRef: MatDialogRef<unknown> | null = null;

  readonly currentUser = this.authService.currentUser;

  // Cart State
  readonly cartItems = this.cartFacade.items;
  readonly isEmpty = this.cartFacade.isEmpty;
  readonly isReady = this.cartFacade.isReady;
  readonly isLoading = this.cartFacade.isLoading;
  readonly isSaving = this.cartFacade.isSaving;
  readonly loadError = this.cartFacade.loadError;
  readonly saveError = this.cartFacade.saveError;

  readonly hasUnsavedChanges = this.cartFacade.hasUnsavedChanges;

  // Inventory State
  readonly stockConflicts = this.cartFacade.stockConflicts;

  readonly unavailableProductIds = this.cartFacade.unavailableProductIds;

  readonly hasStockConflicts = this.cartFacade.hasStockConflicts;

  readonly hasUnavailableProducts = this.cartFacade.hasUnavailableProducts;

  readonly hasInventoryIssues = computed(
    () => this.hasStockConflicts() || this.hasUnavailableProducts(),
  );

  // Order State
  readonly isSubmitting = signal(false);

  readonly orderError = signal<string | null>(null);

  readonly pendingRequest = signal<PlaceOrderRequest | null>(null);

  // Stock Resolution State
  readonly isResolvingStock = signal(false);

  readonly stockDialogError = signal<string | null>(null);

  readonly cartUpdateMessage = signal<string | null>(null);

  private readonly previousCartItems = signal<CartItem[]>([]);

  // Order Summary
  readonly subtotalInPaise = computed(() =>
    this.cartItems().reduce(
      (total, item) => total + Math.round(Number(item.product.price) * 100) * item.quantity,
      0,
    ),
  );

  readonly subtotal = computed(() => this.subtotalInPaise() / 100);

  readonly deliveryCharge = 0;

  readonly totalAmount = computed(() => this.subtotal() + this.deliveryCharge);

  readonly paymentMethod = 'COD';

  // Place Order Eligibility
  readonly canPlaceOrder = computed(
    () =>
      this.cartFacade.canCheckout() &&
      !this.isSubmitting() &&
      !this.isResolvingStock() &&
      !this.pendingRequest(),
  );

  // Stock Correction Eligibility
  readonly canResolveStock = computed(
    () =>
      this.isReady() &&
      !this.isLoading() &&
      !this.isSaving() &&
      !this.hasUnsavedChanges() &&
      !this.isResolvingStock() &&
      !this.isSubmitting() &&
      !this.pendingRequest() &&
      this.hasInventoryIssues(),
  );

  // Prepare Stock Conflict Preview
  readonly affectedProducts = computed(() => {
    const currentItems = new Map(this.cartItems().map((item) => [item.product.productId, item]));

    const previousItems = new Map(
      this.previousCartItems().map((item) => [item.product.productId, item]),
    );

    const conflicts = new Map(
      this.stockConflicts().map((conflict) => [conflict.productId, conflict]),
    );

    const unavailableIds = new Set(this.unavailableProductIds());

    const affectedIds = new Set([...conflicts.keys(), ...unavailableIds]);

    return [...affectedIds].map((productId) => {
      const conflict = conflicts.get(productId);

      const item = currentItems.get(productId) ?? previousItems.get(productId);

      const isUnavailable = unavailableIds.has(productId);

      const requestedQuantity = conflict?.requestedQuantity ?? item?.quantity ?? null;

      const availableQuantity =
        isUnavailable || !Number.isSafeInteger(conflict?.availableQuantity)
          ? 0
          : Math.max(0, conflict!.availableQuantity);

      const correctedQuantity = Math.min(requestedQuantity ?? 0, availableQuantity);

      return {
        productId,

        title: conflict?.title ?? item?.product.title ?? 'Unavailable product',

        productImage: item?.product.productImage ?? null,

        requestedQuantity,

        availableQuantity,

        correctedQuantity,

        isUnavailable,
      };
    });
  });

  // Shipping Address Form
  readonly shippingForm = this.fb.nonNullable.group({
    fullName: [
      this.currentUser()?.name ?? '',
      [Validators.required, Validators.minLength(2), Validators.pattern(/\S/)],
    ],

    mobile: [
      String(this.currentUser()?.mobile ?? ''),
      [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)],
    ],

    addressLine1: ['', [Validators.required, Validators.minLength(5), Validators.pattern(/\S/)]],

    addressLine2: [''],

    city: ['', [Validators.required, Validators.pattern(/\S/)]],

    state: ['', [Validators.required, Validators.pattern(/\S/)]],

    pinCode: ['', [Validators.required, Validators.pattern(/^[1-9]\d{5}$/)]],

    country: ['India', Validators.required],
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.stockDialogRef?.close();
    });
  }

  getImageUrl(image: string): string {
    return `${environment.apiUrl.replace(/\/$/, '')}/${image.replace(/^\/+/, '')}`;
  }

  getItemTotal(price: string, quantity: number): number {
    return (Math.round(Number(price) * 100) * quantity) / 100;
  }

  // Open Stock Conflict Dialog
  reviewStockIssues(): void {
    if (
      this.stockDialogRef ||
      this.isSaving() ||
      this.isResolvingStock() ||
      this.isSubmitting() ||
      this.pendingRequest()
    ) {
      return;
    }

    this.previousCartItems.set([...this.cartItems()]);

    this.stockDialogError.set(null);
    this.cartUpdateMessage.set(null);

    // Fetch Latest Inventory Information
    this.cartFacade.loadCart();

    this.stockDialogRef = this.dialog.open(this.stockConflictDialog(), {
      width: '600px',
      maxWidth: '95vw',
      disableClose: true,
      autoFocus: false,
    });

    this.stockDialogRef
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.stockDialogRef = null;
      });
  }

  // Refresh Latest Cart
  refreshStockDialog(): void {
    if (this.isLoading() || this.isSaving() || this.isResolvingStock()) {
      return;
    }

    this.stockDialogError.set(null);

    this.cartFacade.loadCart();
  }

  // Close Stock Dialog
  closeStockDialog(): void {
    if (this.isResolvingStock()) {
      return;
    }

    this.stockDialogRef?.close();
  }

  // Return To Cart
  backToCart(): void {
    if (this.isResolvingStock()) {
      return;
    }

    this.stockDialogRef?.close();

    this.router.navigate(['/cart']);
  }

  // Resolve Stock Conflicts
  resolveStockConflicts(): void {
    if (!this.canResolveStock()) {
      return;
    }

    this.stockDialogError.set(null);

    this.isResolvingStock.set(true);

    this.cartFacade
      .resolveStockConflicts()
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isResolvingStock.set(false);
        }),
      )
      .subscribe({
        next: () => {
          this.pendingRequest.set(null);
          this.orderError.set(null);

          this.cartUpdateMessage.set(
            this.isEmpty()
              ? 'Unavailable products have been removed from your cart.'
              : 'Your cart has been updated. Review the revised order total before placing your order.',
          );

          this.stockDialogRef?.close();
        },

        error: (error: unknown) => {
          this.stockDialogError.set(this.getErrorMessage(error, 'Unable to update your cart.'));
        },
      });
  }

  // Identify Inventory Conflict
  private isInventoryConflict(error: unknown): boolean {
    return (
      error instanceof HttpErrorResponse &&
      error.status === 409 &&
      ['INSUFFICIENT_STOCK', 'PRODUCT_UNAVAILABLE'].includes(error.error?.code)
    );
  }

  // Place Order
  placeOrder(): void {
    if (this.isSubmitting() || this.isResolvingStock()) {
      return;
    }

    this.orderError.set(null);
    this.cartUpdateMessage.set(null);

    let payload = this.pendingRequest();

    // Prepare New Checkout Request
    if (!payload) {
      if (!this.canPlaceOrder()) {
        return;
      }

      this.shippingForm.markAllAsTouched();

      if (this.shippingForm.invalid) {
        return;
      }

      const address = this.shippingForm.getRawValue();

      const expectedTotalInPaise = this.subtotalInPaise() + Math.round(this.deliveryCharge * 100);

      if (!Number.isSafeInteger(expectedTotalInPaise) || expectedTotalInPaise < 0) {
        this.orderError.set('Invalid order total.');

        return;
      }

      payload = {
        checkoutRequestId: crypto.randomUUID(),

        paymentMethod: 'COD',

        expectedProducts: this.cartItems().map((item) => ({
          productId: item.product.productId,
          quantity: item.quantity,
        })),

        expectedTotalInPaise,

        shippingAddress: {
          fullName: address.fullName.trim(),

          mobile: address.mobile.trim(),

          addressLine1: address.addressLine1.trim(),

          addressLine2: address.addressLine2.trim(),

          city: address.city.trim(),

          state: address.state.trim(),

          pinCode: address.pinCode.trim(),

          country: address.country,
        },
      };

      this.pendingRequest.set(payload);
    }

    this.isSubmitting.set(true);

    this.shippingForm.disable();

    this.orderService
      .placeOrder(payload)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isSubmitting.set(false);
        }),
      )
      .subscribe({
        next: (order) => {
          this.pendingRequest.set(null);

          this.cartFacade.loadCart();

          this.router.navigate(['/order-confirmation', order.orderId]);
        },

        error: (error: unknown) => {
          // Definitive Inventory Rejection
          if (this.isInventoryConflict(error)) {
            this.pendingRequest.set(null);

            this.shippingForm.enable();

            this.isSubmitting.set(false);

            this.reviewStockIssues();

            return;
          }

          this.orderError.set(
            this.getErrorMessage(error, 'Unable to confirm order. Please retry.'),
          );

          // Definitive Request Rejection
          if (error instanceof HttpErrorResponse && [400, 409, 422].includes(error.status)) {
            this.pendingRequest.set(null);

            this.shippingForm.enable();

            if (error.status === 409) {
              this.cartFacade.loadCart();
            }
          }

          // Network Or Server Failure:
          // Retain Original Request And Checkout Request ID
        },
      });
  }

  // Error Message
  private getErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return error instanceof Error ? error.message : fallback;
  }
}
