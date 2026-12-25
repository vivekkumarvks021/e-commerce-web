import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';

import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { HttpErrorResponse } from '@angular/common/http';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { AdminCategoryService, Category } from '../../services/admin-category';

@Component({
  selector: 'app-categories',
  imports: [
    ReactiveFormsModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSnackBarModule,
  ],
  templateUrl: './categories.html',
})
export class Categories implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly categoryService = inject(AdminCategoryService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  readonly categories = signal<Category[]>([]);

  readonly isLoading = signal(false);
  readonly isSubmitting = signal(false);

  readonly loadError = signal<string | null>(null);
  readonly submitError = signal<string | null>(null);

  readonly categoryForm = this.fb.nonNullable.group({
    categoryName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(80)]],
  });

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    if (this.isLoading()) return;

    this.isLoading.set(true);
    this.loadError.set(null);

    this.categoryService
      .getCategories()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: (categories) => {
          this.categories.set(categories);
        },
        error: (error: unknown) => {
          this.loadError.set(this.getErrorMessage(error, 'Unable to load categories.'));
        },
      });
  }

  addCategory(): void {
    if (this.isSubmitting() || this.isLoading()) return;

    this.categoryForm.markAllAsTouched();
    this.submitError.set(null);

    if (this.categoryForm.invalid) return;

    const categoryName = this.categoryForm.getRawValue().categoryName.trim();

    if (categoryName.length < 2) {
      this.submitError.set('Enter a valid category name.');
      return;
    }

    this.isSubmitting.set(true);

    this.categoryService
      .addCategory(categoryName)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: (response) => {
          this.categoryForm.reset();

          this.snackBar.open(response.message, 'Close', {
            duration: 3000,
          });

          this.loadCategories();
        },
        error: (error: unknown) => {
          this.submitError.set(this.getErrorMessage(error, 'Unable to add category.'));
        },
      });
  }

  private getErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return error instanceof Error ? error.message : fallback;
  }
}
