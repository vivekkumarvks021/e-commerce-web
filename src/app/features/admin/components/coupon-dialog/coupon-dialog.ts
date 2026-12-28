import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';

import { CurrencyPipe } from '@angular/common';

import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

import { MatIconModule } from '@angular/material/icon';

import { HttpErrorResponse } from '@angular/common/http';

import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';

import { finalize, map } from 'rxjs';

import { CouponService } from '@features/coupons/services/coupon.service';

import type {
  Coupon,
  CouponDiscountType,
  CreateCouponRequest,
  UpdateCouponRequest,
} from '@features/coupons/models/coupon.model';

import { parsePriceToPaise } from '@features/products/utils/product-pricing.util';

interface CouponDialogData {
  coupon: Coupon | null;
}

@Component({
  selector: 'app-coupon-dialog',

  imports: [ReactiveFormsModule, MatDialogModule, MatIconModule, CurrencyPipe],

  templateUrl: './coupon-dialog.html',
  styleUrl: './coupon-dialog.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CouponDialog {
  private readonly fb = inject(FormBuilder);

  private readonly couponService = inject(CouponService);

  private readonly destroyRef = inject(DestroyRef);

  private readonly dialogRef = inject(MatDialogRef<CouponDialog>);

  private readonly data = inject<CouponDialogData>(MAT_DIALOG_DATA);

  readonly coupon = this.data.coupon;

  readonly isEditMode = !!this.coupon;

  readonly isSubmitting = signal(false);

  readonly submitError = signal<string | null>(null);

  private readonly now = new Date();

  private readonly defaultExpiry = new Date(this.now.getTime() + 7 * 24 * 60 * 60 * 1000);

  // Coupon Form
  readonly couponForm = this.fb.nonNullable.group({
    code: [
      this.coupon?.code ?? '',
      [Validators.required, Validators.pattern(/^[A-Za-z0-9_-]{3,30}$/)],
    ],

    description: [this.coupon?.description ?? '', Validators.maxLength(250)],

    discountType: [
      this.coupon?.discountType ?? ('PERCENTAGE' as CouponDiscountType),
      Validators.required,
    ],

    discountValue: [this.getInitialDiscountValue(), Validators.required],

    minOrderAmount: [
      this.formatAmount(this.coupon?.minOrderAmountInPaise ?? 0),
      Validators.required,
    ],

    maxDiscount: [this.formatAmount(this.coupon?.maxDiscountInPaise ?? null)],

    usageLimit: [this.coupon?.usageLimit?.toString() ?? ''],

    perUserUsageLimit: [this.coupon?.perUserUsageLimit?.toString() ?? '1', Validators.required],

    startsAt: [
      this.toDateTimeInput(this.coupon?.startsAt ?? this.now.toISOString()),
      Validators.required,
    ],

    expiresAt: [
      this.toDateTimeInput(this.coupon?.expiresAt ?? this.defaultExpiry.toISOString()),
      Validators.required,
    ],
  });

  // Reactive Form State
  readonly formValue = toSignal(
    this.couponForm.valueChanges.pipe(map(() => this.couponForm.getRawValue())),
    {
      initialValue: this.couponForm.getRawValue(),
    },
  );

  readonly isPercentage = computed(() => this.formValue().discountType === 'PERCENTAGE');

  // Discount Preview On ₹1000 Cart
  readonly previewDiscount = computed(() => {
    const form = this.formValue();

    const sampleSubtotal = 100000;

    const minOrderAmount = parsePriceToPaise(form.minOrderAmount);

    if (minOrderAmount === null || minOrderAmount > sampleSubtotal) {
      return 0;
    }

    let discount: number;

    if (form.discountType === 'PERCENTAGE') {
      const percentage = this.parsePositiveInteger(form.discountValue);

      if (percentage === null || percentage > 100) {
        return 0;
      }

      discount = Math.floor((sampleSubtotal * percentage) / 100);

      if (form.maxDiscount.trim()) {
        const maxDiscount = parsePriceToPaise(form.maxDiscount);

        if (maxDiscount === null || maxDiscount <= 0) {
          return 0;
        }

        discount = Math.min(discount, maxDiscount);
      }
    } else {
      const amount = parsePriceToPaise(form.discountValue);

      if (amount === null || amount <= 0) {
        return 0;
      }

      discount = amount;
    }

    return Math.min(discount, sampleSubtotal) / 100;
  });

  // Convert Paise To Rupees
  private formatAmount(value: number | null): string {
    if (value === null) {
      return '';
    }

    const rupees = Math.floor(value / 100);

    const paise = String(value % 100).padStart(2, '0');

    return `${rupees}.${paise}`;
  }

  private getInitialDiscountValue(): string {
    if (!this.coupon) {
      return '';
    }

    return this.coupon.discountType === 'PERCENTAGE'
      ? String(this.coupon.discountValue)
      : this.formatAmount(this.coupon.discountValue);
  }

  // Convert UTC Date To IST Input
  private toDateTimeInput(value: string): string {
    const date = new Date(value);

    const istOffset = 330 * 60 * 1000;

    return new Date(date.getTime() + istOffset).toISOString().slice(0, 19);
  }

  // Convert IST Input To UTC
  private toUtcDate(value: string): string | null {
    const date = new Date(`${value}+05:30`);

    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  // Positive Integer Validation
  private parsePositiveInteger(value: string): number | null {
    if (!/^\d+$/.test(value.trim())) {
      return null;
    }

    const number = Number(value);

    return Number.isSafeInteger(number) && number > 0 ? number : null;
  }

  // Clear Discount Fields On Type Change
  onDiscountTypeChange(): void {
    this.couponForm.controls.discountValue.setValue('');

    this.couponForm.controls.maxDiscount.setValue('');

    this.submitError.set(null);
  }

  // Close Dialog
  close(): void {
    if (!this.isSubmitting()) {
      this.dialogRef.close();
    }
  }

  // Create Or Update Coupon
  onSubmit(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.submitError.set(null);

    this.couponForm.markAllAsTouched();

    const form = this.couponForm.getRawValue();

    if (this.couponForm.invalid) {
      this.submitError.set('Please complete all required fields.');
      return;
    }

    // Validate Discount
    const discountValue =
      form.discountType === 'PERCENTAGE'
        ? this.parsePositiveInteger(form.discountValue)
        : parsePriceToPaise(form.discountValue);

    if (
      discountValue === null ||
      discountValue <= 0 ||
      (form.discountType === 'PERCENTAGE' && discountValue > 100)
    ) {
      this.submitError.set(
        form.discountType === 'PERCENTAGE'
          ? 'Enter a discount percentage between 1 and 100.'
          : 'Enter a valid discount amount.',
      );

      return;
    }

    // Validate Minimum Order Amount
    const minOrderAmountInPaise = parsePriceToPaise(form.minOrderAmount);

    if (minOrderAmountInPaise === null) {
      this.submitError.set('Enter a valid minimum order amount.');
      return;
    }

    // Validate Maximum Discount
    let maxDiscountInPaise: number | null = null;

    if (form.discountType === 'PERCENTAGE' && form.maxDiscount.trim()) {
      maxDiscountInPaise = parsePriceToPaise(form.maxDiscount);

      if (maxDiscountInPaise === null || maxDiscountInPaise <= 0) {
        this.submitError.set('Enter a valid maximum discount.');
        return;
      }
    }

    // Validate Total Usage Limit
    const usageLimit = form.usageLimit.trim() ? this.parsePositiveInteger(form.usageLimit) : null;

    if (form.usageLimit.trim() && usageLimit === null) {
      this.submitError.set('Enter a valid total usage limit.');
      return;
    }

    if (this.coupon && usageLimit !== null && usageLimit < this.coupon.usedCount) {
      this.submitError.set('Usage limit cannot be less than existing redemptions.');

      return;
    }

    // Validate Per User Usage Limit
    const perUserUsageLimit = this.parsePositiveInteger(form.perUserUsageLimit);

    if (perUserUsageLimit === null) {
      this.submitError.set('Enter a valid per-customer usage limit.');
      return;
    }

    // Validate Coupon Dates
    const startsAt =
      this.coupon && form.startsAt === this.toDateTimeInput(this.coupon.startsAt)
        ? this.coupon.startsAt
        : this.toUtcDate(form.startsAt);

    const expiresAt =
      this.coupon && form.expiresAt === this.toDateTimeInput(this.coupon.expiresAt)
        ? this.coupon.expiresAt
        : this.toUtcDate(form.expiresAt);

    if (!startsAt || !expiresAt || new Date(startsAt).getTime() >= new Date(expiresAt).getTime()) {
      this.submitError.set('Expiry date must be after the start date.');
      return;
    }

    // Common Coupon Payload
    const payload: UpdateCouponRequest = {
      description: form.description.trim(),

      discountType: form.discountType,

      discountValue,

      minOrderAmountInPaise,

      maxDiscountInPaise,

      usageLimit,

      perUserUsageLimit,

      startsAt,

      expiresAt,
    };

    const createPayload: CreateCouponRequest = {
      ...payload,

      code: form.code.trim().toUpperCase(),

      isActive: true,
    };

    this.isSubmitting.set(true);

    this.couponForm.disable();

    this.dialogRef.disableClose = true;

    const request$ = this.coupon
      ? this.couponService.updateCoupon(this.coupon.couponId, payload)
      : this.couponService.createCoupon(createPayload);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.isSubmitting.set(false);

          this.couponForm.enable();

          this.dialogRef.disableClose = false;
        }),
      )
      .subscribe({
        next: (response) => {
          this.dialogRef.close(response);
        },

        error: (error: unknown) => {
          this.submitError.set(this.getErrorMessage(error));
        },
      });
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return error instanceof Error ? error.message : 'Unable to save coupon.';
  }
}
