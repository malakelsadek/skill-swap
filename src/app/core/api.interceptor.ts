import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, tap, throwError } from 'rxjs';
import { AuthService } from './services/auth.service';
import { NotifyService } from './services/notify.service';

/**
 * Feedback for every server response. Successful changes show the server's message.
 * Form errors (422, and 401 on login) are left to the form that sent the request.
 */
export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  const notify = inject(NotifyService);
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    tap((event) => {
      if (event instanceof HttpResponse && req.method !== 'GET') {
        const message = (event.body as { message?: string } | null)?.message;
        if (message) notify.success(message);
      }
    }),
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !req.url.endsWith('/login')) {
        auth.forget();
        notify.error('Please log in again.');
        router.navigateByUrl('/login');
      } else if (error.status === 403) {
        notify.error(error.error?.message ?? 'You are not allowed to do this.');
      } else if (error.status === 404) {
        notify.error(error.error?.message ?? 'Request not found');
      } else if (error.status === 419) {
        notify.error('Your session expired. Please try again.');
        void auth.init(); // fetches a fresh security token
      } else if (error.status === 429) {
        notify.error('Too many attempts. Wait a minute and try again.');
      } else if ((error.status === 0 || error.status >= 500) && !req.url.endsWith('/chat')) {
        notify.error('The server is unavailable. Please try again later.');
      }
      return throwError(() => error);
    }),
  );
};
