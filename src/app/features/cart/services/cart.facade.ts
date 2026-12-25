import { inject, Injectable } from '@angular/core';
import { Store } from '@ngrx/store';

import { Product } from '@features/products/models/product.model';

import { cartActions } from '../store/cart.actions';

import {
  selectCartItems,
  selectCartCount,
  selectCartSubtotal,
  selectIsCartEmpty,
} from '../store/cart.selectors';

@Injectable({
  providedIn: 'root',
})
export class CartFacade {
  private readonly store = inject(Store);

  readonly items = this.store.selectSignal(selectCartItems);

  readonly count = this.store.selectSignal(selectCartCount);

  readonly subtotal = this.store.selectSignal(selectCartSubtotal);

  readonly isEmpty = this.store.selectSignal(selectIsCartEmpty);

  addProduct(product: Product): void {
    this.store.dispatch(cartActions.addProduct({ product }));
  }

  removeProduct(productId: string): void {
    this.store.dispatch(cartActions.removeProduct({ productId }));
  }

  increaseQuantity(productId: string): void {
    this.store.dispatch(cartActions.increaseQuantity({ productId }));
  }

  decreaseQuantity(productId: string): void {
    this.store.dispatch(cartActions.decreaseQuantity({ productId }));
  }

  clearCart(): void {
    this.store.dispatch(cartActions.clearCart());
  }
}
