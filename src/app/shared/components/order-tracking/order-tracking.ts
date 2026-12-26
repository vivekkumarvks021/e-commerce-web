import { Component, computed, input } from '@angular/core';

import { DatePipe, NgClass, TitleCasePipe } from '@angular/common';

import { MatIconModule } from '@angular/material/icon';

import {
  OrderStatus,
  OrderStatusHistory,
  OrderShipment,
} from '@features/orders/models/order.model';

type TrackingState = 'completed' | 'current' | 'upcoming';

interface TrackingStep {
  status: string;
  updatedAt: string | null;
  state: TrackingState;
}

@Component({
  selector: 'app-order-tracking',
  imports: [DatePipe, NgClass, TitleCasePipe, MatIconModule],
  templateUrl: './order-tracking.html',
  styleUrl: './order-tracking.css',
})
export class OrderTracking {
  // Signal Inputs
  readonly status = input.required<OrderStatus>();

  readonly statusHistory = input<OrderStatusHistory[]>([]);

  readonly shipment = input<OrderShipment | null>(null);

  readonly showProcessing = input(false);

  // Create Tracking Timeline
  readonly timeline = computed<TrackingStep[]>(() => {
    const currentStatus: string = this.status();

    const history = this.statusHistory();

    const steps: TrackingStep[] = history.map((item) => ({
      status: item.status,
      updatedAt: item.updatedAt,

      state: item.status === currentStatus ? 'current' : 'completed',
    }));

    // Handle Orders with Incomplete Historical Data
    const hasCurrentStatus = steps.some((step) => step.status === currentStatus);

    if (!hasCurrentStatus) {
      steps.push({
        status: currentStatus,
        updatedAt: null,
        state: 'current',
      });
    }

    // No Upcoming Steps for Terminal Statuses
    if (currentStatus === 'DELIVERED' || currentStatus === 'CANCELLED') {
      return steps;
    }

    const includesProcessing =
      this.showProcessing() ||
      currentStatus === 'PROCESSING' ||
      steps.some((step) => step.status === 'PROCESSING');

    const orderFlow = [
      'PLACED',
      'CONFIRMED',

      ...(includesProcessing ? ['PROCESSING'] : []),

      'SHIPPED',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
    ];

    const currentIndex = orderFlow.indexOf(currentStatus);

    if (currentIndex === -1) {
      return steps;
    }

    // Add Upcoming Statuses
    const upcomingStatuses = orderFlow.slice(currentIndex + 1);

    for (const status of upcomingStatuses) {
      if (!steps.some((step) => step.status === status)) {
        steps.push({
          status,
          updatedAt: null,
          state: 'upcoming',
        });
      }
    }

    return steps;
  });

  // Status Description
  readonly statusMessage = computed(() => {
    switch (this.status()) {
      case 'PLACED':
        return 'Your order has been placed successfully.';

      case 'CONFIRMED':
        return 'Your order has been confirmed.';

      case 'SHIPPED':
        return 'Your order is on the way.';

      case 'OUT_FOR_DELIVERY':
        return 'Your order is out for delivery.';

      case 'DELIVERED':
        return 'Your order has been delivered successfully.';

      case 'CANCELLED':
        return 'Your order has been cancelled.';

      default:
        return 'Your order is being processed.';
    }
  });

  // Timeline Icon
  getStepIcon(step: TrackingStep): string {
    if (step.state === 'upcoming') {
      return 'schedule';
    }

    if (step.status === 'CANCELLED') {
      return 'cancel';
    }

    if (step.state === 'completed') {
      return 'check';
    }

    switch (step.status) {
      case 'SHIPPED':
      case 'OUT_FOR_DELIVERY':
        return 'local_shipping';

      case 'DELIVERED':
        return 'check_circle';

      default:
        return 'radio_button_checked';
    }
  }

  // Timeline Icon Colors
  getStepClass(step: TrackingStep): string {
    if (step.state === 'upcoming') {
      return 'bg-slate-100 text-slate-400';
    }

    if (step.status === 'CANCELLED') {
      return 'bg-red-100 text-red-600';
    }

    if (step.state === 'completed' || step.status === 'DELIVERED') {
      return 'bg-emerald-100 text-emerald-600';
    }

    return 'bg-violet-100 text-violet-600';
  }
}
