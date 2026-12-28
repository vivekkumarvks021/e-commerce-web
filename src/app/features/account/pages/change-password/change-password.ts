import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';

import { HttpErrorResponse } from '@angular/common/http';

import {
  AbstractControl,
  FormBuilder,
  FormGroupDirective,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';

import { MatIconModule } from '@angular/material/icon';

import { MatButtonModule } from '@angular/material/button';

import { MatFormFieldModule } from '@angular/material/form-field';

import { MatInputModule } from '@angular/material/input';

import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { finalize } from 'rxjs';

import { AccountService } from '../../services/account.service';

// Validate Password Byte Length
const passwordByteLengthValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const value = control.value;

  if (typeof value !== 'string') {
    return null;
  }

  const byteLength = new TextEncoder().encode(value).length;

  return byteLength > 72 ? { passwordByteLength: true } : null;
};

// Validate Confirm Password
const passwordsMatchValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const password = control.get('newPassword')?.value;

  const confirmPassword = control.get('confirmPassword')?.value;

  if (!password || !confirmPassword) {
    return null;
  }

  return password === confirmPassword ? null : { passwordMismatch: true };
};

// Prevent Same Current And New Password
const differentPasswordValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const currentPassword = control.get('currentPassword')?.value;

  const newPassword = control.get('newPassword')?.value;

  if (!currentPassword || !newPassword) {
    return null;
  }

  return currentPassword === newPassword ? { samePassword: true } : null;
};

@Component({
  selector: 'app-change-password',

  imports: [
    ReactiveFormsModule,
    MatIconModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSnackBarModule,
  ],

  templateUrl: './change-password.html',

  styleUrl: './change-password.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangePassword {
  private readonly fb = inject(FormBuilder);

  private readonly accountService = inject(AccountService);

  private readonly snackBar = inject(MatSnackBar);

  private readonly destroyRef = inject(DestroyRef);

  // API State
  readonly isSubmitting = signal(false);

  readonly submitError = signal<string | null>(null);

  // Password Visibility
  readonly showCurrentPassword = signal(false);

  readonly showNewPassword = signal(false);

  readonly showConfirmPassword = signal(false);

  // Password Form
  readonly passwordForm = this.fb.nonNullable.group(
    {
      currentPassword: ['', [Validators.required, Validators.maxLength(1024)]],

      newPassword: [
        '',
        [
          Validators.required,
          Validators.minLength(8),
          Validators.pattern(/\S/),
          passwordByteLengthValidator,
        ],
      ],

      confirmPassword: ['', [Validators.required]],
    },

    {
      validators: [passwordsMatchValidator, differentPasswordValidator],
    },
  );

  // Change Password
  onSubmit(formDirective: FormGroupDirective): void {
    if (this.isSubmitting()) {
      return;
    }

    this.submitError.set(null);

    this.passwordForm.markAllAsTouched();

    if (this.passwordForm.invalid) {
      return;
    }

    const { currentPassword, newPassword } = this.passwordForm.getRawValue();

    this.isSubmitting.set(true);

    this.passwordForm.disable();

    this.accountService
      .changePassword({
        currentPassword,
        newPassword,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.passwordForm.enable();

          this.isSubmitting.set(false);
        }),
      )
      .subscribe({
        next: (response) => {
          // Reset Password Form
          formDirective.resetForm({
            currentPassword: '',
            newPassword: '',
            confirmPassword: '',
          });

          this.showCurrentPassword.set(false);

          this.showNewPassword.set(false);

          this.showConfirmPassword.set(false);

          this.snackBar.open(response.message, 'Close', {
            duration: 3000,
          });
        },

        error: (error: unknown) => {
          this.submitError.set(this.getErrorMessage(error));
        },
      });
  }

  // Extract API Error
  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return error instanceof Error ? error.message : 'Unable to change password.';
  }
}
