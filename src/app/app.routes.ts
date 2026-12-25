import { Routes } from '@angular/router';

import { authGuard } from '@core/guards/auth.guard';
import { guestGuard } from '@core/guards/guest.guard';

export const routes: Routes = [
  {
    path: 'auth',
    canActivate: [guestGuard],
    canActivateChild: [guestGuard],
    loadChildren: () => import('@features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: '',
    canActivate: [authGuard],
    canActivateChild: [authGuard],

    loadComponent: () =>
      import('@layouts/storefront-layout/storefront-layout').then((m) => m.StorefrontLayout),

    loadChildren: () =>
      import('@layouts/storefront-layout/storefront.routes').then((m) => m.STOREFRONT_ROUTES),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
