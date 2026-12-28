import {
  ApplicationConfig,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';

import { provideRouter } from '@angular/router';

import { provideHttpClient, withInterceptors } from '@angular/common/http';

import { provideEffects } from '@ngrx/effects';

import { provideStore, provideState } from '@ngrx/store';

import { provideStoreDevtools } from '@ngrx/store-devtools';

import { routes } from './app.routes';

import { authInterceptor } from '@core/interceptors/auth.interceptor';

import { AuthService } from '@features/auth/services/auth.service';

// Cart Store
import { cartFeature } from '@features/cart/store/cart.reducer';
import { CartEffects } from '@features/cart/store/cart.effects';

// Wishlist Store
import { wishlistFeature } from '@features/wishlist/store/wishlist.reducer';
import { WishlistEffects } from '@features/wishlist/store/wishlist.effects';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),

    // Application Routing
    provideRouter(routes),

    // HTTP Configuration
    provideHttpClient(withInterceptors([authInterceptor])),

    // Root Store
    provideStore(),

    // Feature Stores
    provideState(cartFeature),
    provideState(wishlistFeature),

    // Register Effects
    provideEffects(CartEffects, WishlistEffects),

    // Restore Authentication Session
    provideAppInitializer(() => {
      const authService = inject(AuthService);

      return authService.restoreSession();
    }),

    // NgRx DevTools
    ...(isDevMode()
      ? [
          provideStoreDevtools({
            maxAge: 25,
            autoPause: true,
          }),
        ]
      : []),
  ],
};
