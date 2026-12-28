import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { CurrencyPipe } from '@angular/common';

import { MatIconModule } from '@angular/material/icon';

import type { Order } from '@features/orders/models/order.model';

@Component({
  selector: 'app-order-price-summary',

  imports: [CurrencyPipe, MatIconModule],

  templateUrl: './order-price-summary.html',

  styleUrl: './order-price-summary.css',

  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderPriceSummary {
  // Required Order Snapshot
  readonly order = input.required<Order>();

  // Customizable Total Label
  readonly totalLabel = input('Total Amount');

  // Saved Order Pricing
  readonly pricing = computed(() => {
    const order = this.order();

    // Backward Compatibility For Existing Orders
    const mrpSubtotalInPaise = order.mrpSubtotalInPaise ?? order.subtotalInPaise;

    const productDiscountInPaise =
      order.productDiscountInPaise ?? Math.max(0, mrpSubtotalInPaise - order.subtotalInPaise);

    const couponDiscountInPaise = order.couponDiscountInPaise ?? order.coupon?.discountInPaise ?? 0;

    const totalSavingsInPaise =
      order.totalSavingsInPaise ?? productDiscountInPaise + couponDiscountInPaise;

    // Verify Saved Order Pricing Consistency
    const amounts = [
      mrpSubtotalInPaise,

      productDiscountInPaise,

      couponDiscountInPaise,

      totalSavingsInPaise,

      order.subtotalInPaise,

      order.deliveryChargeInPaise,

      order.totalInPaise,
    ];

    const isConsistent =
      amounts.every((amount) => Number.isSafeInteger(amount) && amount >= 0) &&
      mrpSubtotalInPaise - productDiscountInPaise === order.subtotalInPaise &&
      couponDiscountInPaise <= order.subtotalInPaise &&
      order.subtotalInPaise - couponDiscountInPaise + order.deliveryChargeInPaise ===
        order.totalInPaise &&
      productDiscountInPaise + couponDiscountInPaise === totalSavingsInPaise &&
      (!order.coupon || order.coupon.discountInPaise === couponDiscountInPaise);

    return {
      mrpSubtotalInPaise,

      subtotalInPaise: order.subtotalInPaise,

      productDiscountInPaise,

      couponDiscountInPaise,

      deliveryChargeInPaise: order.deliveryChargeInPaise,

      totalInPaise: order.totalInPaise,

      totalSavingsInPaise,

      isConsistent,
    };
  });

  // Coupon Snapshot
  readonly coupon = computed(() => this.order().coupon ?? null);

  // Product Discount Availability
  readonly hasProductDiscount = computed(() => this.pricing().productDiscountInPaise > 0);

  // Coupon Discount Availability
  readonly hasCouponDiscount = computed(() => this.pricing().couponDiscountInPaise > 0);

  // Total Savings Availability
  readonly hasSavings = computed(() => {
    const pricing = this.pricing();

    return pricing.isConsistent && pricing.totalSavingsInPaise > 0;
  });
}
