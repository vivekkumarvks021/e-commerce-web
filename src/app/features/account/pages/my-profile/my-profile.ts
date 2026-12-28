import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';

import { HttpErrorResponse } from '@angular/common/http';

import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { MatIconModule } from '@angular/material/icon';

import { MatFormFieldModule } from '@angular/material/form-field';

import { MatInputModule } from '@angular/material/input';

import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { finalize } from 'rxjs';

import { AuthService } from '@features/auth/services/auth.service';

import { AccountService } from '../../services/account.service';

import { UpdateProfileRequest } from '../../models/account.model';

@Component({
  selector: 'app-my-profile',

  imports: [
    ReactiveFormsModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSnackBarModule,
  ],

  templateUrl: './my-profile.html',

  styleUrl: './my-profile.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyProfile implements OnInit {
  private readonly fb = inject(FormBuilder);

  private readonly authService = inject(AuthService);

  private readonly accountService = inject(AccountService);

  private readonly snackBar = inject(MatSnackBar);

  private readonly destroyRef = inject(DestroyRef);

  // Current User
  readonly currentUser = this.authService.currentUser;

  // API State
  readonly isSubmitting = signal(false);

  readonly submitError = signal<string | null>(null);

  // Profile Form
  readonly profileForm = this.fb.nonNullable.group({
    name: [
      '',
      [
        Validators.required,
        Validators.minLength(3),
        Validators.maxLength(100),
        Validators.pattern(/\S/),
      ],
    ],

    mobile: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
  });

  ngOnInit(): void {
    this.resetForm();
  }

  // Reset Profile Form
  resetForm(): void {
    if (this.isSubmitting()) {
      return;
    }

    const user = this.currentUser();

    if (!user) {
      return;
    }

    this.profileForm.reset({
      name: user.name,

      mobile: user.mobile,
    });

    this.submitError.set(null);
  }

  // Check Whether Profile Has Changed
  hasChanges(): boolean {
    const user = this.currentUser();

    if (!user) {
      return false;
    }

    const { name, mobile } = this.profileForm.getRawValue();

    return name.trim() !== user.name || mobile.trim() !== user.mobile;
  }

  // Update Profile
  onSubmit(): void {
    if (this.isSubmitting()) {
      return;
    }

    const user = this.currentUser();

    if (!user) {
      return;
    }

    this.submitError.set(null);

    // Normalize Form Values
    const values = this.profileForm.getRawValue();

    this.profileForm.patchValue({
      name: values.name.trim(),

      mobile: values.mobile.trim(),
    });

    this.profileForm.markAllAsTouched();

    if (this.profileForm.invalid || !this.hasChanges()) {
      return;
    }

    const { name, mobile } = this.profileForm.getRawValue();

    // Send Only Changed Fields
    const payload: UpdateProfileRequest = {};

    if (name !== user.name) {
      payload.name = name;
    }

    if (mobile !== user.mobile) {
      payload.mobile = mobile;
    }

    this.isSubmitting.set(true);

    this.profileForm.disable();

    this.accountService
      .updateProfile(payload)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.profileForm.enable();

          this.isSubmitting.set(false);
        }),
      )
      .subscribe({
        next: (response) => {
          // Synchronize Authentication State
          const updated = this.authService.updateCurrentUserProfile(response.user);

          if (!updated) {
            this.submitError.set('Your session has changed. Please reload the page.');

            return;
          }

          // Reset Form With Updated Values
          this.profileForm.reset({
            name: response.user.name,

            mobile: response.user.mobile,
          });

          // Show Success Message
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

    return error instanceof Error ? error.message : 'Unable to update profile.';
  }
}
