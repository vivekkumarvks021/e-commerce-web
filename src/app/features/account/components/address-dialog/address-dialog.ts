import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';

import { HttpErrorResponse } from '@angular/common/http';

import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

import { MatIconModule } from '@angular/material/icon';

import { MatFormFieldModule } from '@angular/material/form-field';

import { MatInputModule } from '@angular/material/input';

import { MatCheckboxModule } from '@angular/material/checkbox';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { finalize } from 'rxjs';

import { AuthService } from '@features/auth/services/auth.service';

import { AddressService } from '../../services/address.service';

import {
  AddressType,
  AddressPayload,
  AddressDialogData,
  AddressDialogResult,
} from '../../models/address.model';

@Component({
  selector: 'app-address-dialog',

  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatCheckboxModule,
  ],

  templateUrl: './address-dialog.html',

  styleUrl: './address-dialog.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddressDialog {
  private readonly fb = inject(FormBuilder);

  private readonly addressService = inject(AddressService);

  private readonly authService = inject(AuthService);

  private readonly destroyRef = inject(DestroyRef);

  private readonly dialogRef: MatDialogRef<AddressDialog, AddressDialogResult> =
    inject(MatDialogRef);

  readonly data = inject<AddressDialogData>(MAT_DIALOG_DATA);

  // Form Mode
  readonly isEditMode = !!this.data.address;

  readonly firstAddress = !this.isEditMode && this.data.firstAddress === true;

  // API State
  readonly isSubmitting = signal(false);

  readonly submitError = signal<string | null>(null);

  // Prevent Duplicate Submission After Unknown Result
  readonly uncertainSave = signal(false);

  // Address Type Options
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
      icon: 'business',
    },
    {
      value: 'OTHER',
      label: 'Other',
      icon: 'location_on',
    },
  ];

  // Existing Address
  private readonly address = this.data.address;

  // Current User
  private readonly currentUser = this.authService.currentUser();

  // Address Form
  readonly addressForm = this.fb.nonNullable.group({
    addressType: this.fb.nonNullable.control<AddressType>(
      this.address?.addressType ?? 'HOME',
      Validators.required,
    ),

    fullName: [
      this.address?.fullName ?? this.currentUser?.name ?? '',
      [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(100),
        Validators.pattern(/\S/),
      ],
    ],

    mobile: [
      this.address?.mobile ?? this.currentUser?.mobile ?? '',
      [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)],
    ],

    addressLine1: [
      this.address?.addressLine1 ?? '',
      [
        Validators.required,
        Validators.minLength(5),
        Validators.maxLength(200),
        Validators.pattern(/\S/),
      ],
    ],

    addressLine2: [this.address?.addressLine2 ?? '', [Validators.maxLength(200)]],

    city: [
      this.address?.city ?? '',
      [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(100),
        Validators.pattern(/\S/),
      ],
    ],

    state: [
      this.address?.state ?? '',
      [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(100),
        Validators.pattern(/\S/),
      ],
    ],

    pinCode: [
      this.address?.pinCode ?? '',
      [Validators.required, Validators.pattern(/^[1-9]\d{5}$/)],
    ],

    isDefault: [this.firstAddress || (this.address?.isDefault ?? false)],
  });

  // Select Address Type
  selectAddressType(type: AddressType): void {
    if (this.isSubmitting() || this.uncertainSave()) {
      return;
    }

    this.addressForm.controls.addressType.setValue(type);
  }

  // Close Dialog
  closeDialog(): void {
    if (this.isSubmitting()) {
      return;
    }

    // Reload Address List After Uncertain Request
    if (this.uncertainSave()) {
      this.dialogRef.close({
        status: 'refresh',
      });

      return;
    }

    this.dialogRef.close();
  }

  // Save Address
  onSubmit(): void {
    if (this.isSubmitting() || this.uncertainSave()) {
      return;
    }

    this.submitError.set(null);

    const values = this.addressForm.getRawValue();

    // Normalize Form Values
    this.addressForm.patchValue({
      fullName: values.fullName.trim(),

      mobile: values.mobile.trim(),

      addressLine1: values.addressLine1.trim(),

      addressLine2: values.addressLine2.trim(),

      city: values.city.trim(),

      state: values.state.trim(),

      pinCode: values.pinCode.trim(),
    });

    this.addressForm.markAllAsTouched();

    if (this.addressForm.invalid) {
      return;
    }

    const formValue = this.addressForm.getRawValue();

    // Common Address Payload
    const payload: AddressPayload = {
      addressType: formValue.addressType,

      fullName: formValue.fullName,

      mobile: formValue.mobile,

      addressLine1: formValue.addressLine1,

      addressLine2: formValue.addressLine2,

      city: formValue.city,

      state: formValue.state,

      pinCode: formValue.pinCode,

      country: 'India',
    };

    this.isSubmitting.set(true);

    this.addressForm.disable();

    // Create Or Update Request
    const request$ = this.address
      ? this.addressService.updateAddress(this.address.addressId, payload)
      : this.addressService.addAddress({
          ...payload,

          isDefault: this.firstAddress || formValue.isDefault,
        });

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isSubmitting.set(false);

          if (!this.uncertainSave()) {
            this.addressForm.enable();
          }
        }),
      )
      .subscribe({
        next: (response) => {
          this.dialogRef.close({
            status: 'saved',

            response,
          });
        },

        error: (error: unknown) => {
          const message = this.getErrorMessage(error);

          // Request May Have Reached The Server
          const uncertain =
            !(error instanceof HttpErrorResponse) ||
            error.status === 0 ||
            error.status === 408 ||
            error.status >= 500;

          if (uncertain) {
            this.uncertainSave.set(true);

            this.submitError.set(`${message} Refresh your address list before attempting again.`);

            return;
          }

          this.submitError.set(message);
        },
      });
  }

  // Extract API Error
  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return error instanceof Error ? error.message : 'Unable to save address.';
  }
}
