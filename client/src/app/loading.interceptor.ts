import { HttpContextToken, HttpInterceptorFn } from '@angular/common/http';
import { inject, NgZone } from '@angular/core';
import { Observable, finalize } from 'rxjs';
import { LoadingIndicatorService } from './loading-indicator.service';

export const SKIP_GLOBAL_LOADING = new HttpContextToken<boolean>(() => false);

function deliverInAngularZone<T>(source: Observable<T>, zone: NgZone): Observable<T> {
  return new Observable<T>((observer) => source.subscribe({
    next: (value) => zone.run(() => observer.next(value)),
    error: (error: unknown) => zone.run(() => observer.error(error)),
    complete: () => zone.run(() => observer.complete())
  }));
}

export const loadingInterceptor: HttpInterceptorFn = (request, next) => {
  const zone = inject(NgZone);
  const skipGlobalLoading = request.context.get(SKIP_GLOBAL_LOADING);
  const response = deliverInAngularZone(next(request), zone);
  if (skipGlobalLoading) return response;

  const loadingIndicator = inject(LoadingIndicatorService);
  loadingIndicator.requestStarted();
  return response.pipe(finalize(() => zone.run(() => loadingIndicator.requestFinished())));
};
