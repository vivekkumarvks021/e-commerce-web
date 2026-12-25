import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from '@features/auth/services/auth.service';

export const adminGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  console.log('Current User:', authService.currentUser());
  console.log('Is Admin:', authService.isAdmin());
  console.log('Is Authenticated:', authService.isAuthenticated());

  if (!authService.hasValidSession()) {
    return router.createUrlTree(['/auth/login']);
  }

  if (!authService.isAdmin()) {
    return router.createUrlTree(['/']);
  }

  return true;
};
