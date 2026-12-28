import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';

import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { HttpErrorResponse } from '@angular/common/http';

import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

import { MatIconModule } from '@angular/material/icon';

import { MatFormFieldModule } from '@angular/material/form-field';

import { MatInputModule } from '@angular/material/input';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { finalize, timeout } from 'rxjs';

import { ReviewService } from '../../services/review.service';

import { ReviewDialogData, ReviewDialogResult } from '../../models/review.model';

@Component({
  selector: 'app-review-dialog',

  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
  ],

  templateUrl: './review-dialog.html',

  styleUrl: './review-dialog.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReviewDialog {
  private readonly fb = inject(FormBuilder);

  private readonly reviewService = inject(ReviewService);

  private readonly destroyRef = inject(DestroyRef);

  private readonly dialogRef = inject<MatDialogRef<ReviewDialog, ReviewDialogResult>>(MatDialogRef);

  readonly data = inject<ReviewDialogData>(MAT_DIALOG_DATA);

  // Dialog Mode
  readonly isEditMode = !!this.data.review;

  // Rating Options
  readonly ratings = [1, 2, 3, 4, 5];

  readonly hoverRating = signal(0);

  private readonly ratingLabels: Record<number, string> = {
    0: 'Select a rating',

    1: 'Very Poor',

    2: 'Poor',

    3: 'Average',

    4: 'Good',

    5: 'Excellent',
  };

  // Loading & Error State
  readonly isSubmitting = signal(false);

  readonly submitError = signal<string | null>(null);

  private readonly requiresRefresh = signal(false);

  // Review Form
  readonly reviewForm = this.fb.nonNullable.group({
    rating: [
      this.data.review?.rating ?? 0,
      [Validators.required, Validators.min(1), Validators.max(5)],
    ],

    comment: [this.data.review?.comment ?? '', [Validators.maxLength(1000)]],
  });

  // Select Rating
  selectRating(rating: number): void {
    if (this.isSubmitting() || !this.ratings.includes(rating)) {
      return;
    }

    this.reviewForm.controls.rating.setValue(rating);

    this.reviewForm.controls.rating.markAsTouched();

    this.submitError.set(null);
  }

  // Get Rating Label
  getRatingLabel(rating: number): string {
    return this.ratingLabels[rating] ?? 'Select a rating';
  }

  // Submit Review
  onSubmit(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.submitError.set(null);

    this.reviewForm.markAllAsTouched();

    if (this.reviewForm.invalid) {
      return;
    }

    const { rating, comment } = this.reviewForm.getRawValue();

    if (!this.ratings.includes(rating)) {
      return;
    }

    this.isSubmitting.set(true);

    this.hoverRating.set(0);

    this.reviewForm.disable();

    this.reviewService
      .saveReview(this.data.productId, {
        rating,

        comment: comment.trim(),
      })
      .pipe(
        timeout(12000),

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isSubmitting.set(false);

          this.reviewForm.enable();
        }),
      )
      .subscribe({
        next: (response) => {
          this.dialogRef.close({
            status: 'saved',

            review: response.review,

            message: response.message,
          });
        },

        error: (error: unknown) => {
          this.submitError.set(this.getErrorMessage(error));

          // Refresh Eligibility Or Uncertain Save
          if (
            !(error instanceof HttpErrorResponse) ||
            error.status === 0 ||
            error.status === 403 ||
            error.status === 404 ||
            error.status >= 500
          ) {
            this.requiresRefresh.set(true);
          }
        },
      });
  }

  // Close Dialog
  closeDialog(): void {
    if (this.isSubmitting()) {
      return;
    }

    if (this.requiresRefresh()) {
      this.dialogRef.close({
        status: 'refresh',
      });

      return;
    }

    this.dialogRef.close();
  }

  // Error Message Helper
  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return 'Unable to confirm review saving. Please retry.';
  }
}
