import { HttpContextToken, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';
import { LoadingIndicatorService } from './loading-indicator.service';

export const SKIP_GLOBAL_LOADING = new HttpContextToken<boolean>(() => false);

export const loadingInterceptor: HttpInterceptorFn = (request, next) => {
  if (request.context.get(SKIP_GLOBAL_LOADING)) return next(request);
  const loadingIndicator = inject(LoadingIndicatorService);
  loadingIndicator.requestStarted();
  return next(request).pipe(finalize(() => loadingIndicator.requestFinished()));
};
