import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export type ApiParams = Record<string, string | number | boolean | null | undefined>;

/** Same-origin base: the dev proxy and nginx forward /api, so the refresh cookie stays first-party. */
const BASE = '/api';

@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);

  get<T>(path: string, params?: ApiParams): Observable<T> {
    return this.http.get<T>(BASE + path, { params: toParams(params), withCredentials: true });
  }

  post<T>(path: string, body?: unknown): Observable<T> {
    return this.http.post<T>(BASE + path, body ?? {}, { withCredentials: true });
  }

  patch<T>(path: string, body?: unknown): Observable<T> {
    return this.http.patch<T>(BASE + path, body ?? {}, { withCredentials: true });
  }

  /** A file the server streams (the CSV exports). The interceptors still attach the token. */
  getBlob(path: string): Observable<Blob> {
    return this.http.get(BASE + path, { responseType: 'blob', withCredentials: true });
  }

  del<T>(path: string): Observable<T> {
    return this.http.delete<T>(BASE + path, { withCredentials: true });
  }
}

function toParams(params?: ApiParams): HttpParams {
  let out = new HttpParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    out = out.set(key, String(value));
  }
  return out;
}
