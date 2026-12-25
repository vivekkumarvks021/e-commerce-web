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
import { CartEffects } from './features/cart/store/cart.effects';
import { provideStore, provideState } from '@ngrx/store';

import { provideStoreDevtools } from '@ngrx/store-devtools';

import { routes } from './app.routes';

import { authInterceptor } from '@core/interceptors/auth.interceptor';

import { AuthService } from '@features/auth/services/auth.service';

import { cartFeature } from '@features/cart/store/cart.reducer';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),

    provideRouter(routes),

    provideHttpClient(withInterceptors([authInterceptor])),

    provideStore(),
    provideState(cartFeature),
    provideEffects(CartEffects),

    provideAppInitializer(() => {
      const authService = inject(AuthService);

      return authService.restoreSession();
    }),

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
