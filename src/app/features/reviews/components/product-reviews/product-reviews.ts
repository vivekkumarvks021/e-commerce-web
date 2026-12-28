import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  OnChanges,
  signal,
  SimpleChanges,
  TemplateRef,
  viewChild,
} from '@angular/core';

import { DatePipe, DecimalPipe } from '@angular/common';

import { HttpErrorResponse } from '@angular/common/http';

import { MatIconModule } from '@angular/material/icon';

import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';

import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { finalize, Subscription, timeout } from 'rxjs';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { ReviewService } from '../../services/review.service';

import {
  ProductReview,
  RatingSummary,
  ReviewDialogData,
  ReviewDialogResult,
} from '../../models/review.model';

import { ReviewDialog } from '../review-dialog/review-dialog';

@Component({
  selector: 'app-product-reviews',

  imports: [
    DatePipe,
    DecimalPipe,
    MatIconModule,
    MatDialogModule,
    MatPaginatorModule,
    MatSnackBarModule,
  ],

  templateUrl: './product-reviews.html',

  styleUrl: './product-reviews.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductReviews implements OnChanges {
  private readonly reviewService = inject(ReviewService);

  private readonly dialog = inject(MatDialog);

  private readonly snackBar = inject(MatSnackBar);

  private readonly destroyRef = inject(DestroyRef);

  // Inputs
  readonly productId = input.required<string>();

  readonly productTitle = input.required<string>();

  // Review Data
  readonly reviews = signal<ProductReview[]>([]);

  readonly summary = signal<RatingSummary | null>(null);

  // Current User Review
  readonly myReview = signal<ProductReview | null>(null);

  readonly canReview = signal(false);

  // Loading State
  readonly isLoadingReviews = signal(false);

  readonly isLoadingEligibility = signal(false);

  readonly isDeletingReview = signal(false);

  readonly isDialogOpen = signal(false);

  // Error State
  readonly reviewLoadError = signal<string | null>(null);

  readonly eligibilityError = signal<string | null>(null);

  readonly mutationError = signal<string | null>(null);

  // Pagination State
  readonly totalReviews = signal(0);

  readonly pageIndex = signal(0);

  readonly pageSize = signal(5);

  readonly pageSizeOptions = [5, 10, 20];

  // Rating Stars
  readonly stars = [1, 2, 3, 4, 5];

  // Request Management
  private reviewRequest: Subscription | null = null;

  private eligibilityRequest: Subscription | null = null;

  private deleteRequest: Subscription | null = null;

  private productVersion = 0;

  // Dialog References
  private reviewDialogRef: MatDialogRef<ReviewDialog, ReviewDialogResult> | null = null;

  private deleteDialogRef: MatDialogRef<unknown, boolean> | null = null;

  private readonly deleteReviewDialog =
    viewChild.required<TemplateRef<unknown>>('deleteReviewDialog');

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.productVersion++;

      this.reviewDialogRef?.close();

      this.deleteDialogRef?.close();
    });
  }

  // Handle Product Changes
  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['productId']) {
      return;
    }

    this.productVersion++;

    // Cancel Previous Product Requests
    this.reviewRequest?.unsubscribe();

    this.eligibilityRequest?.unsubscribe();

    this.deleteRequest?.unsubscribe();

    // Close Previous Product Dialogs
    this.reviewDialogRef?.close();

    this.deleteDialogRef?.close();

    this.reviewDialogRef = null;

    this.deleteDialogRef = null;

    // Reset State
    this.reviews.set([]);

    this.summary.set(null);

    this.myReview.set(null);

    this.canReview.set(false);

    this.totalReviews.set(0);

    this.pageIndex.set(0);

    this.reviewLoadError.set(null);

    this.eligibilityError.set(null);

    this.mutationError.set(null);

    this.isLoadingReviews.set(false);

    this.isLoadingEligibility.set(false);

    this.isDeletingReview.set(false);

    this.isDialogOpen.set(false);

    // Fetch Current Product Data
    this.loadReviews();

    this.loadMyReview();
  }

  // Load Product Reviews
  loadReviews(): void {
    const productId = this.productId();

    const version = this.productVersion;

    if (!productId) {
      return;
    }

    // Cancel Previous Review Request
    this.reviewRequest?.unsubscribe();

    this.isLoadingReviews.set(true);

    this.reviewLoadError.set(null);

    this.reviewRequest = this.reviewService
      .getProductReviews(productId, this.pageIndex() + 1, this.pageSize())
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          if (version === this.productVersion) {
            this.isLoadingReviews.set(false);
          }
        }),
      )
      .subscribe({
        next: (response) => {
          if (version !== this.productVersion) {
            return;
          }

          this.summary.set(response.summary);

          this.totalReviews.set(response.pagination.total);

          const lastPageIndex = Math.max(0, response.pagination.totalPages - 1);

          // Handle Reviews Removed From Last Page
          if (this.pageIndex() > lastPageIndex) {
            this.pageIndex.set(lastPageIndex);

            this.loadReviews();

            return;
          }

          this.reviews.set(response.reviews);

          this.pageIndex.set(response.pagination.page - 1);

          this.pageSize.set(response.pagination.limit);
        },

        error: (error: unknown) => {
          if (version !== this.productVersion) {
            return;
          }

          this.reviewLoadError.set(this.getErrorMessage(error, 'Unable to load product reviews.'));
        },
      });
  }

  // Load User Review & Eligibility
  loadMyReview(): void {
    const productId = this.productId();

    const version = this.productVersion;

    if (!productId) {
      return;
    }

    // Cancel Previous Eligibility Request
    this.eligibilityRequest?.unsubscribe();

    this.isLoadingEligibility.set(true);

    this.eligibilityError.set(null);

    this.eligibilityRequest = this.reviewService
      .getMyReview(productId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          if (version === this.productVersion) {
            this.isLoadingEligibility.set(false);
          }
        }),
      )
      .subscribe({
        next: (response) => {
          if (version !== this.productVersion) {
            return;
          }

          this.canReview.set(response.canReview);

          this.myReview.set(response.review);
        },

        error: (error: unknown) => {
          if (version !== this.productVersion) {
            return;
          }

          this.canReview.set(false);

          this.eligibilityError.set(
            this.getErrorMessage(error, 'Unable to verify review eligibility.'),
          );
        },
      });
  }

  // Handle Pagination
  onPageChange(event: PageEvent): void {
    if (this.isLoadingReviews()) {
      return;
    }

    if (this.pageSize() !== event.pageSize) {
      this.pageSize.set(event.pageSize);

      this.pageIndex.set(0);
    } else {
      this.pageIndex.set(event.pageIndex);
    }

    this.loadReviews();
  }

  // Get Rating Star Icon
  getStarIcon(rating: number, star: number): string {
    if (rating >= star) {
      return 'star';
    }

    if (rating >= star - 0.5) {
      return 'star_half';
    }

    return 'star_border';
  }

  // Open Write/Edit Review Dialog
  openReviewDialog(): void {
    if (
      !this.canReview() ||
      this.isLoadingEligibility() ||
      this.eligibilityError() ||
      this.isDeletingReview() ||
      this.isDialogOpen()
    ) {
      return;
    }

    const version = this.productVersion;

    this.mutationError.set(null);

    this.isDialogOpen.set(true);

    this.reviewDialogRef = this.dialog.open<ReviewDialog, ReviewDialogData, ReviewDialogResult>(
      ReviewDialog,
      {
        width: '550px',

        maxWidth: '95vw',

        disableClose: true,

        autoFocus: false,

        data: {
          productId: this.productId(),

          productTitle: this.productTitle(),

          review: this.myReview(),
        },
      },
    );

    this.reviewDialogRef
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (version !== this.productVersion) {
          return;
        }

        this.reviewDialogRef = null;

        this.isDialogOpen.set(false);

        if (result?.status === 'saved') {
          this.myReview.set(result.review);

          this.snackBar.open(result.message, 'Close', {
            duration: 3000,
          });

          this.refreshReviewData();
        } else if (result?.status === 'refresh') {
          this.refreshReviewData();
        }
      });
  }

  // Open Delete Review Confirmation
  confirmDeleteReview(): void {
    if (
      !this.myReview() ||
      this.isLoadingEligibility() ||
      this.eligibilityError() ||
      this.isDeletingReview() ||
      this.isDialogOpen()
    ) {
      return;
    }

    const version = this.productVersion;

    this.mutationError.set(null);

    this.isDialogOpen.set(true);

    this.deleteDialogRef = this.dialog.open<unknown, unknown, boolean>(this.deleteReviewDialog(), {
      width: '450px',

      maxWidth: '95vw',

      disableClose: true,

      autoFocus: false,
    });

    this.deleteDialogRef
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((confirmed) => {
        if (version !== this.productVersion) {
          return;
        }

        this.deleteDialogRef = null;

        this.isDialogOpen.set(false);

        if (confirmed) {
          this.deleteMyReview();
        }
      });
  }

  // Delete Current User Review
  private deleteMyReview(): void {
    if (!this.myReview() || this.isDeletingReview()) {
      return;
    }

    const version = this.productVersion;

    const productId = this.productId();

    this.isDeletingReview.set(true);

    this.mutationError.set(null);

    this.deleteRequest = this.reviewService
      .deleteReview(productId)
      .pipe(
        timeout(12000),

        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          if (version === this.productVersion) {
            this.isDeletingReview.set(false);
          }
        }),
      )
      .subscribe({
        next: (response) => {
          if (version !== this.productVersion) {
            return;
          }

          this.myReview.set(null);

          this.snackBar.open(response.message, 'Close', {
            duration: 3000,
          });

          // Refresh Average Rating & Review List
          this.refreshReviewData();
        },

        error: (error: unknown) => {
          if (version !== this.productVersion) {
            return;
          }

          this.mutationError.set(this.getErrorMessage(error, 'Unable to confirm review deletion.'));

          // Reconcile With Latest Server State
          this.refreshReviewData();
        },
      });
  }

  // Refresh Review Data
  private refreshReviewData(): void {
    this.pageIndex.set(0);

    this.loadReviews();

    this.loadMyReview();
  }

  // Error Message Helper
  private getErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return error instanceof Error ? error.message : fallback;
  }
}
