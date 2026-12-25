import { Component, computed, inject } from '@angular/core';

import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';

import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { environment } from '@env/environment';
import { AuthService } from '@features/auth/services/auth.service';
import { CartFacade } from '@features/cart/services/cart.facade';
import { DestroyRef, signal } from '@angular/core';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

import { finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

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

  readonly currentUser = this.authService.currentUser;

  // Cart State
  readonly cartItems = this.cartFacade.items;
  readonly isEmpty = this.cartFacade.isEmpty;
  readonly isReady = this.cartFacade.isReady;
  readonly isLoading = this.cartFacade.isLoading;
  readonly isSaving = this.cartFacade.isSaving;
  readonly loadError = this.cartFacade.loadError;
  readonly saveError = this.cartFacade.saveError;

  readonly isSubmitting = signal(false);
  readonly orderError = signal<string | null>(null);
  readonly pendingRequest = signal<PlaceOrderRequest | null>(null);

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

  getImageUrl(image: string): string {
    return `${environment.apiUrl.replace(/\/$/, '')}/${image.replace(/^\/+/, '')}`;
  }

  getItemTotal(price: string, quantity: number): number {
    return (Math.round(Number(price) * 100) * quantity) / 100;
  }

  placeOrder(): void {
    if (this.isSubmitting()) return;

    this.orderError.set(null);

    let payload = this.pendingRequest();

    // Prepare New Checkout Request
    if (!payload) {
      if (!this.isReady() || this.isEmpty() || this.isSaving() || this.saveError()) {
        return;
      }

      this.shippingForm.markAllAsTouched();

      if (this.shippingForm.invalid) return;

      const address = this.shippingForm.getRawValue();

      const expectedTotalInPaise = this.subtotalInPaise() + Math.round(this.deliveryCharge * 100);

      if (!Number.isSafeInteger(expectedTotalInPaise)) {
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
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: (order) => {
          this.pendingRequest.set(null);

          // Reload the cart from database
          this.cartFacade.loadCart();

          this.router.navigate(['/order-confirmation', order.orderId]);
        },

        error: (error: unknown) => {
          const message =
            error instanceof HttpErrorResponse
              ? error.error?.message
              : error instanceof Error
                ? error.message
                : null;

          this.orderError.set(
            typeof message === 'string' ? message : 'Unable to confirm order. Please retry.',
          );

          if (error instanceof HttpErrorResponse && [400, 409, 422].includes(error.status)) {
            // Definitive rejection: allow corrections
            this.pendingRequest.set(null);

            this.shippingForm.enable();

            if (error.status === 409) {
              this.cartFacade.loadCart();
            }
          }

          // For network/server failures, retain the exact request
          // and its checkoutRequestId for retry.
        },
      });
  }
}
