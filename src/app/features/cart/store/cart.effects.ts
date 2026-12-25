import { inject, Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';

import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';

import {
  EMPTY,
  of,
  catchError,
  concatMap,
  filter,
  map,
  switchMap,
  takeUntil,
  withLatestFrom,
} from 'rxjs';

import { cartActions } from './cart.actions';
import { selectCartState } from './cart.reducer';
import { CartService } from '../services/cart.service';

@Injectable()
export class CartEffects {
  private readonly actions$ = inject(Actions);
  private readonly store = inject(Store);
  private readonly cartService = inject(CartService);

  private readonly cartState = this.store.selectSignal(selectCartState);

  readonly loadCart$ = createEffect(() =>
    this.actions$.pipe(
      ofType(cartActions.loadCart),

      withLatestFrom(this.store.select(selectCartState)),

      switchMap(([, state]) =>
        this.cartService.getCart().pipe(
          map((cart) =>
            cartActions.loadCartSuccess({
              cart,
              version: state.sessionVersion,
            }),
          ),

          catchError((error) =>
            of(
              cartActions.loadCartFailure({
                error: this.getErrorMessage(error),
                version: state.sessionVersion,
              }),
            ),
          ),

          takeUntil(this.actions$.pipe(ofType(cartActions.resetCart))),
        ),
      ),
    ),
  );

  readonly saveCart$ = createEffect(() =>
    this.actions$.pipe(
      ofType(
        cartActions.addProduct,
        cartActions.removeProduct,
        cartActions.increaseQuantity,
        cartActions.decreaseQuantity,
        cartActions.clearCart,
        cartActions.retrySave,
      ),

      withLatestFrom(this.store.select(selectCartState)),

      filter(([, state]) => state.loaded),

      map(([, state]) => ({
        version: state.sessionVersion,

        products: state.items.map((item) => ({
          productId: item.product.productId,
          quantity: item.quantity,
        })),
      })),

      concatMap(({ products, version }) => {
        const state = this.cartState();

        if (state.sessionVersion !== version || !state.loaded) {
          return EMPTY;
        }

        return this.cartService.saveCart(products).pipe(
          map((cart) =>
            cartActions.saveCartSuccess({
              cart,
              version,
            }),
          ),

          catchError((error) =>
            of(
              cartActions.saveCartFailure({
                error: this.getErrorMessage(error),
                version,
              }),
            ),
          ),

          takeUntil(this.actions$.pipe(ofType(cartActions.resetCart, cartActions.loadCart))),
        );
      }),
    ),
  );

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return 'Unable to synchronize cart. Please try again.';
  }
}
