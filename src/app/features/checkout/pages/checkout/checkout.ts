import {
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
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
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

import { catchError, finalize, map, Observable, of, switchMap, tap, timeout } from 'rxjs';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { environment } from '@env/environment';

import { AuthService } from '@features/auth/services/auth.service';

import { CartFacade } from '@features/cart/services/cart.facade';
import { CartItem } from '@features/cart/models/cart.model';

import { OrderService } from '@features/orders/services/order';
import { PlaceOrderRequest } from '@features/orders/models/order.model';

import { AddressService } from '@features/account/services/address.service';

import {
  AddressBookResponse,
  SavedAddress,
  AddressType,
  CreateAddressRequest,
  AddressDialogData,
  AddressDialogResult,
} from '@features/account/models/address.model';

import { AddressDialog } from '@features/account/components/address-dialog/address-dialog';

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
    MatCheckboxModule,
    MatSnackBarModule,
  ],

  templateUrl: './checkout.html',
  styleUrl: './checkout.css',
})
export class Checkout implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly cartFacade = inject(CartFacade);
  private readonly orderService = inject(OrderService);
  private readonly addressService = inject(AddressService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  private readonly stockConflictDialog =
    viewChild.required<TemplateRef<unknown>>('stockConflictDialog');

  private stockDialogRef: MatDialogRef<unknown> | null = null;

  private addressDialogRef: MatDialogRef<AddressDialog, AddressDialogResult> | null = null;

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

  private pendingAddressToSave: CreateAddressRequest | null = null;

  // Stock Resolution State
  readonly isResolvingStock = signal(false);

  readonly isStockDialogOpen = signal(false);

  readonly stockDialogError = signal<string | null>(null);

  readonly cartUpdateMessage = signal<string | null>(null);

  private readonly previousCartItems = signal<CartItem[]>([]);

  // Saved Address State
  readonly savedAddresses = signal<SavedAddress[]>([]);

  readonly selectedAddressId = signal<string | null>(null);

  readonly addressMode = signal<'saved' | 'manual'>('saved');

  readonly isLoadingAddresses = signal(false);

  readonly addressesLoaded = signal(false);

  readonly addressLoadError = signal<string | null>(null);

  readonly addressMessage = signal<string | null>(null);

  readonly isAddressDialogOpen = signal(false);

  readonly maxAddresses = 10;

  // Save Address For Future Orders
  readonly saveAddressForLater = signal(false);

  readonly saveAddressType = signal<AddressType>('HOME');

  readonly isSavingAddress = signal(false);

  readonly addressTypes: {
    value: AddressType;
    label: string;
    icon: string;
  }[] = [
    {
      value: 'HOME',
      label: 'Home',
      icon: 'home',
    },
    {
      value: 'WORK',
      label: 'Work',
      icon: 'work_outline',
    },
    {
      value: 'OTHER',
      label: 'Other',
      icon: 'location_on',
    },
  ];

  // Currently Selected Address
  readonly selectedAddress = computed(
    () =>
      this.savedAddresses().find((address) => address.addressId === this.selectedAddressId()) ??
      null,
  );

  // Prevent Address Changes During Checkout
  readonly isAddressSelectionLocked = computed(
    () =>
      this.isSubmitting() ||
      !!this.pendingRequest() ||
      this.isResolvingStock() ||
      this.isStockDialogOpen() ||
      this.isAddressDialogOpen(),
  );

  // Add New Saved Address Eligibility
  readonly canAddAddress = computed(
    () =>
      this.addressesLoaded() &&
      !this.isLoadingAddresses() &&
      !this.addressLoadError() &&
      !this.isAddressSelectionLocked() &&
      this.savedAddresses().length < this.maxAddresses,
  );

  // Save Manual Address Eligibility
  readonly canSaveManualAddress = computed(
    () =>
      this.addressMode() === 'manual' &&
      this.addressesLoaded() &&
      !this.isLoadingAddresses() &&
      !this.addressLoadError() &&
      this.savedAddresses().length < this.maxAddresses,
  );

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

  // Address Selection Eligibility
  readonly hasShippingAddressSelection = computed(() => {
    if (this.addressMode() === 'manual') {
      return true;
    }

    return (
      this.addressesLoaded() &&
      !this.isLoadingAddresses() &&
      !this.addressLoadError() &&
      !!this.selectedAddress()
    );
  });

  // Place Order Eligibility
  readonly canPlaceOrder = computed(
    () =>
      this.cartFacade.canCheckout() &&
      !this.isAddressSelectionLocked() &&
      this.hasShippingAddressSelection(),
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
      this.addressDialogRef?.close();
    });
  }

  ngOnInit(): void {
    this.loadAddresses();
  }

  // Load Saved Addresses
  loadAddresses(): void {
    if (this.isLoadingAddresses() || this.isAddressSelectionLocked()) {
      return;
    }

    this.isLoadingAddresses.set(true);
    this.addressLoadError.set(null);

    this.addressService
      .getAddresses()
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isLoadingAddresses.set(false);
        }),
      )
      .subscribe({
        next: (response) => {
          this.applyAddressBook(response);
        },

        error: (error: unknown) => {
          this.addressLoadError.set(this.getErrorMessage(error, 'Unable to load saved addresses.'));

          // Manual Address Is Available As Fallback
          this.addressMode.set('manual');
          this.saveAddressForLater.set(false);
        },
      });
  }

  // Apply Latest Address Book
  private applyAddressBook(response: AddressBookResponse, preferredAddressId?: string): void {
    const isFirstLoad = !this.addressesLoaded();

    const addresses = response.addresses;

    const previousSelectedId = this.selectedAddressId();

    this.savedAddresses.set(addresses);
    this.addressesLoaded.set(true);
    this.addressLoadError.set(null);

    if (!addresses.length) {
      this.selectedAddressId.set(null);
      this.addressMode.set('manual');

      return;
    }

    // Select Newly Added Address
    if (
      preferredAddressId &&
      addresses.some((address) => address.addressId === preferredAddressId)
    ) {
      this.selectedAddressId.set(preferredAddressId);
      this.addressMode.set('saved');
      this.saveAddressForLater.set(false);

      return;
    }

    // Preserve Existing Selection
    if (
      previousSelectedId &&
      addresses.some((address) => address.addressId === previousSelectedId)
    ) {
      return;
    }

    // Select Default Address On Initial Load
    if (isFirstLoad) {
      const defaultAddress =
        addresses.find((address) => address.addressId === response.defaultAddressId) ??
        addresses[0];

      this.selectedAddressId.set(defaultAddress.addressId);
      this.addressMode.set('saved');

      return;
    }

    // Existing Selection Is No Longer Available
    this.selectedAddressId.set(null);
  }

  // Select Saved Address
  selectAddress(addressId: string): void {
    if (this.isAddressSelectionLocked() || this.isLoadingAddresses() || this.addressLoadError()) {
      return;
    }

    const addressExists = this.savedAddresses().some((address) => address.addressId === addressId);

    if (!addressExists) return;

    this.selectedAddressId.set(addressId);
    this.addressMode.set('saved');

    this.saveAddressForLater.set(false);

    this.addressMessage.set(null);
  }

  // Enter Address Manually
  useManualAddress(): void {
    if (this.isAddressSelectionLocked()) {
      return;
    }

    this.addressMode.set('manual');

    this.addressMessage.set(null);
  }

  // Return To Saved Addresses
  useSavedAddress(): void {
    if (this.isAddressSelectionLocked() || !this.savedAddresses().length) {
      return;
    }

    this.addressMode.set('saved');

    this.saveAddressForLater.set(false);

    this.addressMessage.set(null);
  }

  // Open Add Address Dialog
  openAddAddressDialog(): void {
    if (!this.canAddAddress()) {
      return;
    }

    this.addressMessage.set(null);

    this.isAddressDialogOpen.set(true);

    this.addressDialogRef = this.dialog.open<AddressDialog, AddressDialogData, AddressDialogResult>(
      AddressDialog,
      {
        width: '650px',
        maxWidth: '95vw',
        disableClose: true,
        autoFocus: false,

        data: {
          firstAddress: !this.savedAddresses().length,
        },
      },
    );

    this.addressDialogRef
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        this.addressDialogRef = null;

        this.isAddressDialogOpen.set(false);

        if (result?.status === 'saved') {
          this.applyAddressBook(result.response, result.response.address?.addressId);

          this.addressMessage.set(result.response.message);
        } else if (result?.status === 'refresh') {
          this.loadAddresses();
        }
      });
  }

  // Address Type Label
  getAddressTypeLabel(type: AddressType): string {
    return this.addressTypes.find((item) => item.value === type)?.label ?? 'Other';
  }

  // Save Address Checkbox
  toggleSaveAddress(checked: boolean): void {
    if (this.isAddressSelectionLocked() || !this.canSaveManualAddress()) {
      return;
    }

    this.saveAddressForLater.set(checked);
  }

  // Select Address Type
  changeSaveAddressType(type: AddressType): void {
    if (this.isAddressSelectionLocked() || !this.saveAddressForLater()) {
      return;
    }

    this.saveAddressType.set(type);
  }

  // Normalize Selected Or Entered Shipping Address
  private getShippingAddress(): PlaceOrderRequest['shippingAddress'] | null {
    // Existing Saved Address
    if (this.addressMode() === 'saved') {
      const address = this.selectedAddress();

      if (!address) {
        this.orderError.set('Please select a shipping address.');

        return null;
      }

      return {
        fullName: address.fullName,
        mobile: address.mobile,
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2,
        city: address.city,
        state: address.state,
        pinCode: address.pinCode,
        country: address.country,
      };
    }

    // Manual Shipping Address
    this.shippingForm.markAllAsTouched();

    if (this.shippingForm.invalid) {
      return null;
    }

    const address = this.shippingForm.getRawValue();

    if (address.fullName.trim().length < 2 || address.addressLine1.trim().length < 5) {
      this.orderError.set('Please enter a valid shipping address.');

      return null;
    }

    return {
      fullName: address.fullName.trim(),

      mobile: address.mobile.trim(),

      addressLine1: address.addressLine1.trim(),

      addressLine2: address.addressLine2.trim(),

      city: address.city.trim(),

      state: address.state.trim(),

      pinCode: address.pinCode.trim(),

      country: 'India',
    };
  }

  // Normalize Address For Duplicate Comparison
  private getAddressKey(address: PlaceOrderRequest['shippingAddress']): string {
    return JSON.stringify(
      [
        address.fullName,
        address.mobile,
        address.addressLine1,
        address.addressLine2,
        address.city,
        address.state,
        address.pinCode,
        address.country,
      ].map((value) =>
        String(value ?? '')
          .trim()
          .replace(/\s+/g, ' ')
          .toLowerCase(),
      ),
    );
  }

  // Save Address Only After Successful Order Placement
  private saveAddressAfterOrder(): Observable<void> {
    const address = this.pendingAddressToSave;

    if (!address) {
      return of(undefined);
    }

    // Do Not Automatically Retry Address Creation
    this.pendingAddressToSave = null;

    this.isSavingAddress.set(true);

    return this.addressService.getAddresses().pipe(
      switchMap((response) => {
        const addresses = response.addresses;

        // Prevent Duplicate Saved Address
        const alreadyExists = addresses.some(
          (savedAddress) => this.getAddressKey(savedAddress) === this.getAddressKey(address),
        );

        if (alreadyExists) {
          return of(undefined);
        }

        // Maximum Saved Address Limit
        if (addresses.length >= this.maxAddresses) {
          this.snackBar.open('Order placed. Address book limit has been reached.', 'Close', {
            duration: 5000,
          });

          return of(undefined);
        }

        // Save Address Using Existing Address API
        return this.addressService
          .addAddress({
            ...address,

            isDefault: addresses.length === 0,
          })
          .pipe(
            tap(() => {
              this.snackBar.open('Address saved for future orders.', 'Close', {
                duration: 3000,
              });
            }),

            map(() => undefined),
          );
      }),

      timeout(8000),

      // Address Failure Must Not Fail A Successful Order
      catchError(() => {
        this.snackBar.open(
          'Order placed successfully. Address saving could not be confirmed. Check Saved Addresses.',
          'Close',
          {
            duration: 6000,
          },
        );

        return of(undefined);
      }),

      finalize(() => {
        this.isSavingAddress.set(false);
      }),
    );
  }

  // Get Product Image URL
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
      this.isAddressDialogOpen() ||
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

    this.cartFacade.loadCart();

    this.isStockDialogOpen.set(true);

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
        this.isStockDialogOpen.set(false);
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

    void this.router.navigate(['/cart']);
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

          this.pendingAddressToSave = null;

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
    if (
      this.isSubmitting() ||
      this.isResolvingStock() ||
      this.isAddressDialogOpen() ||
      this.isStockDialogOpen()
    ) {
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

      const shippingAddress = this.getShippingAddress();

      if (!shippingAddress) {
        return;
      }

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

        shippingAddress,
      };

      // Prepare Optional Address Save Request
      this.pendingAddressToSave =
        this.canSaveManualAddress() && this.saveAddressForLater()
          ? {
              ...shippingAddress,

              country: 'India',

              addressType: this.saveAddressType(),
            }
          : null;

      // Preserve Exact Request For Retry
      this.pendingRequest.set(payload);
    }

    this.isSubmitting.set(true);

    this.shippingForm.disable();

    this.orderService
      .placeOrder(payload)
      .pipe(
        // Save Address Only After Order Is Confirmed
        switchMap((order) => this.saveAddressAfterOrder().pipe(map(() => order))),

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isSubmitting.set(false);
        }),
      )
      .subscribe({
        next: (order) => {
          this.pendingRequest.set(null);

          this.pendingAddressToSave = null;

          this.saveAddressForLater.set(false);

          // Reload Cart From Database
          this.cartFacade.loadCart();

          void this.router.navigate(['/order-confirmation', order.orderId]);
        },

        error: (error: unknown) => {
          // Definitive Inventory Rejection
          if (this.isInventoryConflict(error)) {
            this.pendingRequest.set(null);

            this.pendingAddressToSave = null;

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

            this.pendingAddressToSave = null;

            this.shippingForm.enable();

            if (error.status === 409) {
              this.cartFacade.loadCart();
            }
          }

          // Network Or Server Failure:
          // Retain Original Checkout Request
          // And Optional Address Snapshot For Retry
        },
      });
  }

  // Error Message Helper
  private getErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return error instanceof Error ? error.message : fallback;
  }
}
