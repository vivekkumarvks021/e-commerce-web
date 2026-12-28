import { Routes } from '@angular/router';

export const accountRoutes: Routes = [
  {
    path: '',

    loadComponent: () =>
      import('./layouts/account-layout/account-layout').then((m) => m.AccountLayout),

    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'profile',
      },

      {
        path: 'profile',

        loadComponent: () => import('./pages/my-profile/my-profile').then((m) => m.MyProfile),
      },

      {
        path: 'change-password',

        loadComponent: () =>
          import('./pages/change-password/change-password').then((m) => m.ChangePassword),
      },
    ],
  },
];
