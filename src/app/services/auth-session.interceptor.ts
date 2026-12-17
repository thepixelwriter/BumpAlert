import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL } from './api-endpoint';
import { AuthService } from './auth.service';

export const authSessionInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(API_BASE_URL) || !request.headers.has('Authorization')) {
    return next(request);
  }

  const auth = inject(AuthService);
  return next(request).pipe(catchError((error: unknown) => {
    if (error instanceof HttpErrorResponse && error.status === 401) {
      auth.invalidateSession();
    }
    return throwError(() => error);
  }));
};
