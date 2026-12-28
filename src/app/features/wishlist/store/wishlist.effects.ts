import { inject, Injectable } from '@angular/core';

import { HttpErrorResponse } from '@angular/common/http';

import { Actions, createEffect, ofType } from '@ngrx/effects';

import { Store } from '@ngrx/store';

import { catchError, filter, map, mergeMap, of, switchMap, takeUntil, withLatestFrom } from 'rxjs';

import { WishlistService } from '../services/wishlist.service';

import { wishlistActions } from './wishlist.actions';

import { selectWishlistState } from './wishlist.reducer';

@Injectable()
export class WishlistEffects {
  private readonly actions$ = inject(Actions);

  private readonly store = inject(Store);

  private readonly wishlistService = inject(WishlistService);

  // Load Wishlist
  readonly loadWishlist$ = createEffect(() =>
    this.actions$.pipe(
      ofType(wishlistActions.loadWishlist),

      withLatestFrom(this.store.select(selectWishlistState)),

      filter(([, state]) => state.loading && !Object.keys(state.pendingOperations).length),

      switchMap(([, state]) =>
        this.wishlistService.getMyWishlist().pipe(
          map((wishlist) =>
            wishlistActions.loadWishlistSuccess({
              wishlist,

              version: state.sessionVersion,
            }),
          ),

          catchError((error: unknown) =>
            of(
              wishlistActions.loadWishlistFailure({
                error: this.getErrorMessage(error),

                version: state.sessionVersion,
              }),
            ),
          ),

          takeUntil(this.actions$.pipe(ofType(wishlistActions.resetWishlist))),
        ),
      ),
    ),
  );

  // Add Product To Wishlist
  readonly addProduct$ = createEffect(() =>
    this.actions$.pipe(
      ofType(wishlistActions.addProduct),

      withLatestFrom(this.store.select(selectWishlistState)),

      filter(([action, state]) => {
        const operation = state.pendingOperations[action.product.productId];

        return operation?.requestId === action.requestId && operation.type === 'ADD';
      }),

      mergeMap(([action, state]) => {
        const { product, requestId } = action;

        const version = state.sessionVersion;

        return this.wishlistService.addProduct(product.productId).pipe(
          map(() =>
            wishlistActions.addProductSuccess({
              product,

              requestId,

              version,
            }),
          ),

          catchError((error: unknown) =>
            of(
              wishlistActions.mutationFailure({
                productId: product.productId,

                requestId,

                version,

                error: this.getErrorMessage(error),
              }),
            ),
          ),

          takeUntil(this.actions$.pipe(ofType(wishlistActions.resetWishlist))),
        );
      }),
    ),
  );

  // Remove Product From Wishlist
  readonly removeProduct$ = createEffect(() =>
    this.actions$.pipe(
      ofType(wishlistActions.removeProduct),

      withLatestFrom(this.store.select(selectWishlistState)),

      filter(([action, state]) => {
        const operation = state.pendingOperations[action.productId];

        return operation?.requestId === action.requestId && operation.type === 'REMOVE';
      }),

      mergeMap(([action, state]) => {
        const { productId, requestId } = action;

        const version = state.sessionVersion;

        return this.wishlistService.removeProduct(productId).pipe(
          map(() =>
            wishlistActions.removeProductSuccess({
              productId,

              requestId,

              version,
            }),
          ),

          catchError((error: unknown) =>
            of(
              wishlistActions.mutationFailure({
                productId,

                requestId,

                version,

                error: this.getErrorMessage(error),
              }),
            ),
          ),

          takeUntil(this.actions$.pipe(ofType(wishlistActions.resetWishlist))),
        );
      }),
    ),
  );

  // Error Message Helper
  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && typeof error.error?.message === 'string') {
      return error.error.message;
    }

    if (error instanceof Error) {
      return error.message;
    }

    return 'Unable to update wishlist. Please try again.';
  }
}
