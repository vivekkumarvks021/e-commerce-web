import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';

import { TokenService } from '@core/services/token.service';
import { environment } from '@env/environment';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const tokenService = inject(TokenService);

  const token = tokenService.getToken();

  const isApiRequest = req.url.startsWith(`${environment.apiUrl}/`);

  const isPublicRequest = [
    `${environment.apiUrl}/login`,
    `${environment.apiUrl}/register`,
  ].includes(req.url);

  if (!token || !isApiRequest || isPublicRequest) {
    return next(req);
  }

  const authRequest = req.clone({
    setHeaders: {
      'x-access-token': token,
    },
  });

  return next(authRequest);
};
