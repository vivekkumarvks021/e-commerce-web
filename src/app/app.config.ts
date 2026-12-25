import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';

import { provideRouter } from '@angular/router';

import { provideHttpClient, withInterceptors } from '@angular/common/http';

import { provideStore, provideState } from '@ngrx/store';

import { provideStoreDevtools } from '@ngrx/store-devtools';

import { routes } from './app.routes';

import { authInterceptor } from '@core/interceptors/auth.interceptor';

import { cartFeature } from '@features/cart/store/cart.reducer';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    // Root NgRx Store
    provideStore(),

    // Cart Feature State
    provideState(cartFeature),

    // Development Only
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
