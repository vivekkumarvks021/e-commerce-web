import { inject, Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';

import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';

import {
  EMPTY,
  of,
  catchError,
  concatMap,
  distinctUntilChanged,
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

  // Load Cart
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

          catchError((error: unknown) =>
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

  // Save Cart
  readonly saveCart$ = createEffect(() =>
    this.actions$.pipe(
      ofType(
        cartActions.addProduct,
        cartActions.removeProduct,
        cartActions.increaseQuantity,
        cartActions.decreaseQuantity,
        cartActions.clearCart,
        cartActions.resolveStockConflicts,
        cartActions.retrySave,
      ),

      withLatestFrom(this.store.select(selectCartState)),

      filter(([, state]) => state.loaded && state.pendingSaves > 0),

      map(([, state]) => ({
        version: state.sessionVersion,

        revision: state.saveRevision,

        products: state.items.map((item) => ({
          productId: item.product.productId,
          quantity: item.quantity,
        })),
      })),

      // Ignore Rejected Or Duplicate Mutations
      distinctUntilChanged(
        (previous, current) =>
          previous.version === current.version && previous.revision === current.revision,
      ),

      // Process Save Requests Sequentially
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

          catchError((error: unknown) => {
            const message = this.getErrorMessage(error);

            // Handle Inventory Conflicts
            if (this.isInventoryConflict(error)) {
              return this.cartService.getCart().pipe(
                map((cart) =>
                  cartActions.saveCartFailure({
                    error: message,
                    version,
                    serverCart: cart,
                  }),
                ),

                catchError(() =>
                  of(
                    cartActions.saveCartFailure({
                      error: message,
                      version,
                      serverCart: null,
                    }),
                  ),
                ),
              );
            }

            // Handle Other API Errors
            return of(
              cartActions.saveCartFailure({
                error: message,
                version,
                serverCart: null,
              }),
            );
          }),

          takeUntil(this.actions$.pipe(ofType(cartActions.resetCart, cartActions.loadCart))),
        );
      }),
    ),
  );

  // Identify Inventory Conflict
  private isInventoryConflict(error: unknown): boolean {
    if (!(error instanceof HttpErrorResponse) || error.status !== 409) {
      return false;
    }

    return ['INSUFFICIENT_STOCK', 'PRODUCT_UNAVAILABLE'].includes(error.error?.code);
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    return 'Unable to synchronize cart. Please try again.';
  }
}
