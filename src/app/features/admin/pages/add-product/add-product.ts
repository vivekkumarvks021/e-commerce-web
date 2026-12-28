import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';

import { FormBuilder, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';

import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { CurrencyPipe } from '@angular/common';

import { HttpErrorResponse } from '@angular/common/http';

import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';

import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { finalize, map } from 'rxjs';

import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';

import { environment } from '@env/environment';

import { AdminCategoryService, Category } from '../../services/admin-category';

import { AdminProductService } from '../../services/admin-product';

import {
  getProductPricing,
  parsePriceToPaise,
} from '@features/products/utils/product-pricing.util';

// Validate Money Amount
const moneyAmountValidator: ValidatorFn = (control) => {
  if (control.value === '') {
    return null;
  }

  return parsePriceToPaise(control.value) === null ? { invalidAmount: true } : null;
};

// Validate MRP And Selling Price
const productPricingValidator: ValidatorFn = (control) => {
  const price = parsePriceToPaise(control.get('price')?.value);

  const mrp = parsePriceToPaise(control.get('mrp')?.value);

  if (price === null || mrp === null) {
    return null;
  }

  return price > mrp ? { priceExceedsMrp: true } : null;
};

@Component({
  selector: 'app-add-product',

  imports: [
    ReactiveFormsModule,
    RouterLink,
    CurrencyPipe,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatSnackBarModule,
    MatSelectModule,
  ],

  templateUrl: './add-product.html',
})
export class AddProduct implements OnInit {
  private readonly fb = inject(FormBuilder);

  private readonly productService = inject(AdminProductService);

  private readonly router = inject(Router);

  private readonly route = inject(ActivatedRoute);

  private readonly snackBar = inject(MatSnackBar);

  private readonly destroyRef = inject(DestroyRef);

  private readonly categoryService = inject(AdminCategoryService);

  // Form Mode
  readonly productId = this.route.snapshot.paramMap.get('productId');

  readonly isEditMode = this.productId !== null;

  readonly maxStockQuantity = Number.MAX_SAFE_INTEGER;

  // Loading State
  readonly isLoadingProduct = signal(false);

  readonly isSubmitting = signal(false);

  // Image State
  readonly selectedImage = signal<File | null>(null);

  readonly imagePreview = signal<string | null>(null);

  readonly existingImage = signal<string | null>(null);

  readonly displayedImage = computed(() => this.imagePreview() ?? this.existingImage());

  // Error State
  readonly imageError = signal<string | null>(null);

  readonly submitError = signal<string | null>(null);

  readonly loadError = signal<string | null>(null);

  // Category State
  readonly categories = signal<Category[]>([]);

  readonly isLoadingCategories = signal(false);

  readonly categoryLoadError = signal<string | null>(null);

  // Reactive Form
  readonly productForm = this.fb.nonNullable.group(
    {
      title: ['', [Validators.required, Validators.minLength(3)]],

      mrp: [
        '',
        [
          Validators.required,
          Validators.maxLength(20),
          Validators.pattern(/^\d+(\.\d{1,2})?$/),
          moneyAmountValidator,
        ],
      ],

      price: [
        '',
        [
          Validators.required,
          Validators.maxLength(20),
          Validators.pattern(/^\d+(\.\d{1,2})?$/),
          moneyAmountValidator,
        ],
      ],

      description: ['', [Validators.required, Validators.pattern(/\S/)]],

      category: ['', [Validators.required, Validators.pattern(/\S/)]],

      stockQuantity: [
        {
          value: 0,
          disabled: this.isEditMode,
        },
        [
          Validators.required,
          Validators.min(0),
          Validators.max(this.maxStockQuantity),
          Validators.pattern(/^\d+$/),
        ],
      ],
    },
    {
      validators: productPricingValidator,
    },
  );

  // Convert Reactive Form Values Into Signal
  private readonly formValues = toSignal(
    this.productForm.valueChanges.pipe(map(() => this.productForm.getRawValue())),
    {
      initialValue: this.productForm.getRawValue(),
    },
  );

  // Live Product Pricing Preview
  readonly pricingPreview = computed(() => {
    const { price, mrp } = this.formValues();

    return getProductPricing(price, mrp);
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.releasePreview();
    });
  }

  ngOnInit(): void {
    this.loadCategories();

    if (this.isEditMode) {
      this.loadProduct();
    }
  }

  // Load Existing Product
  loadProduct(): void {
    if (!this.productId || this.isLoadingProduct()) {
      return;
    }

    this.isLoadingProduct.set(true);

    this.loadError.set(null);

    this.productService
      .getProduct(this.productId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isLoadingProduct.set(false);
        }),
      )
      .subscribe({
        next: (product) => {
          this.productForm.patchValue({
            title: product.title,

            // Handle Legacy Products
            mrp: product.mrp ?? product.price,

            price: product.price,

            description: product.description,

            category: product.category.trim().toLowerCase(),

            stockQuantity: product.stockQuantity,
          });

          const baseUrl = environment.apiUrl.replace(/\/$/, '');

          const imagePath = product.productImage.replace(/^\/+/, '');

          this.existingImage.set(`${baseUrl}/${imagePath}`);
        },

        error: (error: unknown) => {
          this.loadError.set(this.getErrorMessage(error, 'Unable to load product.'));
        },
      });
  }

  // Image Selection
  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    const file = input.files?.[0];

    this.clearImage();

    if (!file) {
      return;
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

    if (!allowedTypes.includes(file.type)) {
      this.imageError.set('Only JPEG, PNG, WebP and AVIF are allowed.');

      input.value = '';

      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.imageError.set('Image size must not exceed 5 MB.');

      input.value = '';

      return;
    }

    this.selectedImage.set(file);

    this.imagePreview.set(URL.createObjectURL(file));
  }

  // Remove Selected Image
  removeImage(input: HTMLInputElement): void {
    this.clearImage();

    input.value = '';
  }

  private releasePreview(): void {
    const preview = this.imagePreview();

    if (preview) {
      URL.revokeObjectURL(preview);
    }
  }

  private clearImage(): void {
    this.releasePreview();

    this.selectedImage.set(null);

    this.imagePreview.set(null);

    this.imageError.set(null);
  }

  // Submit Product
  onSubmit(): void {
    if (
      this.isSubmitting() ||
      this.isLoadingProduct() ||
      this.loadError() ||
      this.isLoadingCategories() ||
      this.categoryLoadError()
    ) {
      return;
    }

    this.submitError.set(null);

    this.productForm.markAllAsTouched();

    const image = this.selectedImage();

    // Image Mandatory For New Product
    if (!this.isEditMode && !image) {
      this.imageError.set('Product image is required.');

      return;
    }

    if (this.productForm.invalid || this.imageError()) {
      return;
    }

    const { title, mrp, price, description, category, stockQuantity } =
      this.productForm.getRawValue();

    // Validate Product Title
    if (title.trim().length < 3) {
      this.submitError.set('Product title must contain at least 3 characters.');

      return;
    }

    // Validate Product Pricing
    if (!getProductPricing(price, mrp)) {
      this.submitError.set('Enter valid pricing. Selling price cannot exceed MRP.');

      return;
    }

    // Validate Category
    if (!this.categoryExists(category)) {
      this.submitError.set('Please select a valid category.');

      return;
    }

    // Validate Initial Stock
    if (!this.isEditMode && (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0)) {
      this.submitError.set('Enter a valid non-negative stock quantity.');

      return;
    }

    // Prepare Form Data
    const formData = new FormData();

    formData.append('title', title.trim());

    formData.append('mrp', mrp.trim());

    formData.append('price', price.trim());

    formData.append('description', description.trim());

    formData.append('category', category.trim());

    // Initial Stock Only For New Product
    if (!this.isEditMode) {
      formData.append('stockQuantity', String(stockQuantity));
    }

    if (image) {
      formData.append('productImage', image);
    }

    this.isSubmitting.set(true);

    const request$ = this.productId
      ? this.productService.updateProduct(this.productId, formData)
      : this.productService.addProduct(formData);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isSubmitting.set(false);
        }),
      )
      .subscribe({
        next: (response) => {
          this.snackBar.open(response.message, 'Close', {
            duration: 3000,
          });

          void this.router.navigate(['/admin/products']);
        },

        error: (error: unknown) => {
          this.submitError.set(this.getErrorMessage(error, 'Unable to save product.'));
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

  // Load Categories
  loadCategories(): void {
    if (this.isLoadingCategories()) {
      return;
    }

    this.isLoadingCategories.set(true);

    this.categoryLoadError.set(null);

    this.categoryService
      .getCategories()
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isLoadingCategories.set(false);
        }),
      )
      .subscribe({
        next: (categories) => {
          this.categories.set(categories);
        },

        error: (error: unknown) => {
          this.categoryLoadError.set(this.getErrorMessage(error, 'Unable to load categories.'));
        },
      });
  }

  // Validate Selected Category
  categoryExists(categoryName: string): boolean {
    return this.categories().some((category) => category.categoryName === categoryName);
  }
}
