import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';

import { HttpErrorResponse } from '@angular/common/http';

import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import {
  Product,
  StockAdjustmentRequest,
  StockAdjustmentReason,
  StockAdjustmentType,
} from '@features/products/models/product.model';

import { ProductService } from '@features/products/services/product';

import { getProductImageUrl } from '@features/products/utils/product-image.util';

import { AdminProductService } from '../../services/admin-product';

export interface StockAdjustmentDialogData {
  productId: string;
  activeOnly?: boolean;
}

@Component({
  selector: 'app-stock-adjustment-dialog',

  imports: [MatDialogModule, MatIconModule],

  templateUrl: './stock-adjustment-dialog.html',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StockAdjustmentDialog implements OnInit {
  private readonly data = inject<StockAdjustmentDialogData>(MAT_DIALOG_DATA);

  private readonly dialogRef: MatDialogRef<StockAdjustmentDialog, boolean> = inject(MatDialogRef);

  private readonly productService = inject(AdminProductService);

  private readonly inventoryService = inject(ProductService);

  private readonly snackBar = inject(MatSnackBar);

  private readonly destroyRef = inject(DestroyRef);

  // Product State
  readonly product = signal<Product | null>(null);

  readonly isLoadingProduct = signal(false);

  readonly loadError = signal<string | null>(null);

  // Adjustment State
  readonly adjustmentType = signal<StockAdjustmentType>('INCREASE');

  readonly adjustmentQuantity = signal<number | null>(1);

  readonly adjustmentReason = signal<StockAdjustmentReason>('RESTOCK');

  readonly isUpdatingStock = signal(false);

  readonly stockError = signal<string | null>(null);

  readonly pendingAdjustment = signal<StockAdjustmentRequest | null>(null);

  // Adjustment Reasons
  readonly adjustmentReasons = computed<
    {
      value: StockAdjustmentReason;
      label: string;
    }[]
  >(() => {
    if (this.adjustmentType() === 'INCREASE') {
      return [
        {
          value: 'RESTOCK',
          label: 'New Stock Received',
        },
        {
          value: 'CORRECTION',
          label: 'Inventory Correction',
        },
      ];
    }

    return [
      {
        value: 'DAMAGED',
        label: 'Damaged Products',
      },
      {
        value: 'EXPIRED',
        label: 'Expired Products',
      },
      {
        value: 'LOST',
        label: 'Lost Products',
      },
      {
        value: 'CORRECTION',
        label: 'Inventory Correction',
      },
    ];
  });

  // Signed Adjustment
  readonly adjustment = computed(() => {
    const quantity = this.adjustmentQuantity();

    if (quantity === null || !Number.isSafeInteger(quantity) || quantity <= 0) {
      return null;
    }

    return this.adjustmentType() === 'INCREASE' ? quantity : -quantity;
  });

  // Estimated New Stock
  readonly stockAfter = computed(() => {
    const product = this.product();

    const adjustment = this.adjustment();

    if (!product || adjustment === null) {
      return null;
    }

    const stock = product.stockQuantity + adjustment;

    if (!Number.isSafeInteger(stock) || stock < 0) {
      return null;
    }

    return stock;
  });

  // Prevent Form Modification During Request
  readonly isAdjustmentLocked = computed(
    () => this.isLoadingProduct() || this.isUpdatingStock() || this.pendingAdjustment() !== null,
  );

  // Allow Closing Dialog
  readonly canClose = computed(() => !this.isUpdatingStock() && this.pendingAdjustment() === null);

  // Validate Submission
  readonly canUpdateStock = computed(() => {
    if (!this.product() || this.isLoadingProduct() || this.isUpdatingStock() || this.loadError()) {
      return false;
    }

    if (this.pendingAdjustment()) {
      return true;
    }

    return this.adjustment() !== null && this.stockAfter() !== null;
  });

  ngOnInit(): void {
    this.loadProduct();
  }

  // Fetch Latest Available Stock
  loadProduct(): void {
    if (this.isLoadingProduct() || this.pendingAdjustment()) {
      return;
    }

    this.isLoadingProduct.set(true);
    this.loadError.set(null);
    this.product.set(null);

    this.productService
      .getProduct(this.data.productId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isLoadingProduct.set(false);
        }),
      )
      .subscribe({
        next: (product) => {
          if (this.data.activeOnly && !product.isActive) {
            this.loadError.set('This product is currently inactive.');

            return;
          }

          this.product.set(product);
        },

        error: (error: unknown) => {
          this.loadError.set(this.getErrorMessage(error, 'Unable to load product details.'));
        },
      });
  }

  // Product Image URL
  getImageUrl(image: string): string {
    return getProductImageUrl(image);
  }

  // Change Adjustment Type
  changeAdjustmentType(type: StockAdjustmentType): void {
    if (this.isAdjustmentLocked()) {
      return;
    }

    this.adjustmentType.set(type);

    this.adjustmentReason.set(type === 'INCREASE' ? 'RESTOCK' : 'DAMAGED');

    this.stockError.set(null);
  }

  // Change Adjustment Quantity
  onQuantityChange(event: Event): void {
    if (this.isAdjustmentLocked()) {
      return;
    }

    const input = event.target as HTMLInputElement;

    this.adjustmentQuantity.set(Number.isNaN(input.valueAsNumber) ? null : input.valueAsNumber);

    this.stockError.set(null);
  }

  // Change Adjustment Reason
  onReasonChange(event: Event): void {
    if (this.isAdjustmentLocked()) {
      return;
    }

    const select = event.target as HTMLSelectElement;

    const reason = this.adjustmentReasons().find((item) => item.value === select.value);

    if (!reason) {
      return;
    }

    this.adjustmentReason.set(reason.value);

    this.stockError.set(null);
  }

  // Close Dialog
  closeDialog(): void {
    if (!this.canClose()) {
      return;
    }

    this.dialogRef.close(false);
  }

  // Update Product Stock
  updateStock(): void {
    if (!this.canUpdateStock()) {
      return;
    }

    const product = this.product();

    if (!product) {
      return;
    }

    const existingRequest = this.pendingAdjustment();

    let payload = existingRequest;

    // Generate ID Only For New Request
    if (!payload) {
      const adjustment = this.adjustment();

      if (adjustment === null) {
        return;
      }

      payload = {
        adjustmentRequestId: crypto.randomUUID(),

        adjustment,

        reason: this.adjustmentReason(),
      };

      this.pendingAdjustment.set(payload);
    }

    this.isUpdatingStock.set(true);
    this.stockError.set(null);

    this.inventoryService
      .updateProductStock(product.productId, payload)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isUpdatingStock.set(false);
        }),
      )
      .subscribe({
        next: (response) => {
          this.pendingAdjustment.set(null);

          this.snackBar.open(response.message, 'Close', {
            duration: 3000,
          });

          // Notify Parent Component About Successful Update
          this.dialogRef.close(true);
        },

        error: (error: unknown) => {
          const message = this.getErrorMessage(error, 'Unable to update product stock.');

          // Definitive Rejection
          const rejected =
            error instanceof HttpErrorResponse &&
            (error.status === 409 ||
              (!existingRequest && [400, 401, 403, 404, 422].includes(error.status)));

          if (rejected) {
            this.pendingAdjustment.set(null);

            this.stockError.set(message);

            const availableQuantity = error.error?.availableQuantity;

            if (Number.isSafeInteger(availableQuantity) && availableQuantity >= 0) {
              this.product.set({
                ...product,

                stockQuantity: availableQuantity,
              });
            } else {
              // Reload Latest Product Information
              this.loadProduct();
            }

            return;
          }

          // Unknown Result: Preserve Existing Request ID
          this.stockError.set(
            `${message} Retry the same request to avoid duplicate stock adjustment.`,
          );
        },
      });
  }

  // Error Handler
  private getErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return error instanceof Error ? error.message : fallback;
  }
}
