import { inject, Injectable } from '@angular/core';
import {
  HttpInterceptor,
  HttpRequest,
  HttpHandler,
  HttpEvent,
} from '@angular/common/http';
import { Observable, finalize } from 'rxjs';
import { LoadingService } from '../services/loading.service';
@Injectable()
export class LoadingInterceptor implements HttpInterceptor {
  private loadingService = inject(LoadingService);
  private requestCount = 0;

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    // Skip loading for certain requests (e.g., polling, background sync)
    if (req.headers.has('X-Silent-Loading')) {
      return next.handle(req);
    }

    this.showLoading();
    return next.handle(req).pipe(
      finalize(() => this.hideLoading())
    );
  }

  private showLoading(): void {
    this.requestCount++;
    if (this.requestCount === 1) {
      this.loadingService.show();
    }
  }

  private hideLoading(): void {
    this.requestCount = Math.max(0, this.requestCount - 1);
    if (this.requestCount === 0) {
      this.loadingService.hide();
    }
  }
}