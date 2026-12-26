import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';

import { CurrencyPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

import { finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { OrderService } from '../../services/order';
import { Order } from '../../models/order.model';

@Component({
  selector: 'app-order-confirmation',
  imports: [RouterLink, MatIconModule, CurrencyPipe, DatePipe],
  templateUrl: './order-confirmation.html',
})
export class OrderConfirmation implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly orderService = inject(OrderService);
  private readonly destroyRef = inject(DestroyRef);

  readonly orderId = this.route.snapshot.paramMap.get('orderId');

  readonly order = signal<Order | null>(null);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  readonly isDetailsMode = this.route.snapshot.data['mode'] === 'details';

  ngOnInit(): void {
    this.loadOrder();
  }

  loadOrder(): void {
    if (this.isLoading()) return;

    if (!this.orderId) {
      this.error.set('Invalid order ID.');
      return;
    }

    this.isLoading.set(true);
    this.error.set(null);

    this.orderService
      .getOrder(this.orderId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: (order) => {
          this.order.set(order);
        },

        error: () => {
          this.error.set('Unable to load order details.');
        },
      });
  }
}
