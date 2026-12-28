import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
  TemplateRef,
} from '@angular/core';

import { HttpErrorResponse } from '@angular/common/http';

import { MatIconModule } from '@angular/material/icon';

import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { finalize, Observable } from 'rxjs';

import { AddressService } from '../../services/address.service';

import {
  AddressBookResponse,
  AddressMutationResponse,
  SavedAddress,
  AddressType,
  AddressDialogData,
  AddressDialogResult,
} from '../../models/address.model';

import { AddressDialog } from '../../components/address-dialog/address-dialog';

@Component({
  selector: 'app-saved-addresses',

  imports: [MatIconModule, MatDialogModule, MatSnackBarModule],

  templateUrl: './saved-addresses.html',

  styleUrl: './saved-addresses.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SavedAddresses implements OnInit {
  private readonly addressService = inject(AddressService);

  private readonly dialog = inject(MatDialog);

  private readonly snackBar = inject(MatSnackBar);

  private readonly destroyRef = inject(DestroyRef);

  // Address Book State
  private readonly addressBook = signal<AddressBookResponse | null>(null);

  readonly addresses = computed(() => this.addressBook()?.addresses ?? []);

  readonly isLoaded = computed(() => this.addressBook() !== null);

  // API State
  readonly isLoading = signal(false);

  readonly error = signal<string | null>(null);

  readonly pendingAddressId = signal<string | null>(null);

  readonly isDialogOpen = signal(false);

  readonly maxAddresses = 10;

  // Combined Busy State
  readonly isBusy = computed(
    () => this.isLoading() || !!this.pendingAddressId() || this.isDialogOpen(),
  );

  // Dialog Reference
  private addressDialogRef: MatDialogRef<AddressDialog, AddressDialogResult> | null = null;

  // Address Labels
  private readonly addressLabels: Record<AddressType, string> = {
    HOME: 'Home',
    WORK: 'Work',
    OTHER: 'Other',
  };

  // Address Icons
  private readonly addressIcons: Record<AddressType, string> = {
    HOME: 'home',
    WORK: 'business',
    OTHER: 'location_on',
  };

  ngOnInit(): void {
    this.loadAddresses();
  }

  // Get Address Label
  getAddressLabel(type: AddressType): string {
    return this.addressLabels[type];
  }

  // Get Address Icon
  getAddressIcon(type: AddressType): string {
    return this.addressIcons[type];
  }

  // Load Addresses
  loadAddresses(): void {
    if (this.isLoading() || this.pendingAddressId()) {
      return;
    }

    this.isLoading.set(true);

    this.error.set(null);

    this.addressService
      .getAddresses()
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isLoading.set(false);
        }),
      )
      .subscribe({
        next: (response) => {
          this.addressBook.set(response);
        },

        error: (error: unknown) => {
          this.error.set(this.getErrorMessage(error, 'Unable to load saved addresses.'));
        },
      });
  }

  // Open Add Or Edit Address Dialog
  openAddressDialog(address?: SavedAddress): void {
    if (
      this.isBusy() ||
      !this.isLoaded() ||
      (!address && this.addresses().length >= this.maxAddresses)
    ) {
      return;
    }

    this.isDialogOpen.set(true);

    const dialogRef = this.dialog.open<AddressDialog, AddressDialogData, AddressDialogResult>(
      AddressDialog,
      {
        width: '680px',

        maxWidth: '95vw',

        disableClose: true,

        data: {
          address,

          firstAddress: !address && this.addresses().length === 0,
        },
      },
    );

    this.addressDialogRef = dialogRef;

    dialogRef
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        this.addressDialogRef = null;

        this.isDialogOpen.set(false);

        if (result?.status === 'saved') {
          this.addressBook.set(result.response);

          this.error.set(null);

          this.snackBar.open(result.response.message, 'Close', {
            duration: 3000,
          });
        } else if (result?.status === 'refresh') {
          this.loadAddresses();
        }
      });
  }

  // Set Default Address
  setDefaultAddress(address: SavedAddress): void {
    if (this.isBusy() || address.isDefault) {
      return;
    }

    this.performAddressMutation(
      address.addressId,

      this.addressService.setDefaultAddress(address.addressId),
    );
  }

  // Open Delete Confirmation
  openDeleteDialog(address: SavedAddress, template: TemplateRef<unknown>): void {
    if (this.isBusy()) {
      return;
    }

    this.isDialogOpen.set(true);

    const dialogRef = this.dialog.open<unknown, SavedAddress, boolean>(template, {
      width: '440px',

      maxWidth: '95vw',

      data: address,
    });

    dialogRef
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((confirmed) => {
        this.isDialogOpen.set(false);

        if (confirmed !== true) {
          return;
        }

        this.performAddressMutation(
          address.addressId,

          this.addressService.deleteAddress(address.addressId),
        );
      });
  }

  // Common Address Mutation Handler
  private performAddressMutation(
    addressId: string,
    request$: Observable<AddressMutationResponse>,
  ): void {
    if (this.isBusy()) {
      return;
    }

    this.pendingAddressId.set(addressId);

    let refreshRequired = false;

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.pendingAddressId.set(null);

          if (refreshRequired && !this.destroyRef.destroyed) {
            this.loadAddresses();
          }
        }),
      )
      .subscribe({
        next: (response) => {
          this.addressBook.set(response);

          this.error.set(null);

          this.snackBar.open(response.message, 'Close', {
            duration: 3000,
          });
        },

        error: (error: unknown) => {
          refreshRequired = true;

          this.snackBar.open(this.getErrorMessage(error, 'Unable to update address.'), 'Close', {
            duration: 4000,
          });
        },
      });
  }

  // Extract API Error
  private getErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return error instanceof Error ? error.message : fallback;
  }
}
