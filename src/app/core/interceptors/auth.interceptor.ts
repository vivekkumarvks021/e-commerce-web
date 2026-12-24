import { HttpInterceptorFn, HttpErrorResponse, HttpResponse } from '@angular/common/http';

import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, tap, throwError } from 'rxjs';

import { AuthService } from '@features/auth/services/auth.service';
import { environment } from '@env/environment';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const isApiRequest = req.url.startsWith(`${environment.apiUrl}/`);

  const isPublicRequest = [
    `${environment.apiUrl}/login`,
    `${environment.apiUrl}/register`,
  ].includes(req.url);

  if (!isApiRequest || isPublicRequest) {
    return next(req);
  }

  const token = authService.getValidToken();

  const authRequest = token
    ? req.clone({
        setHeaders: {
          'x-access-token': token,
        },
      })
    : req;

  return next(authRequest).pipe(
    tap((event) => {
      if (event instanceof HttpResponse) {
        const body = event.body as {
          success?: boolean;
          message?: string;
        } | null;

        if (
          body?.success === false &&
          ['token not found.', 'Un-Authorised Token'].includes(body.message ?? '')
        ) {
          throw new HttpErrorResponse({
            status: 401,
            statusText: 'Unauthorized',
            error: body,
            url: req.urlWithParams,
          });
        }
      }
    }),

    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        authService.logout();
        void router.navigate(['/auth/login']);
      }

      return throwError(() => error);
    }),
  );
};
