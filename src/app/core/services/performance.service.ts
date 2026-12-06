import { DOCUMENT, inject, Injectable } from '@angular/core';
import type LogRocket from 'logrocket';
import { defer, Observable, tap } from 'rxjs';

type PerformanceMetric = 'CatalogResponse' | 'CourseDetailResponse' | 'InstructorEarningsResponse';

@Injectable({ providedIn: 'root' })
export class PerformanceService {
  private readonly document = inject(DOCUMENT);
  private readonly appId = this.document.querySelector<HTMLMetaElement>('meta[name="logrocket-app-id"]')?.content.trim();
  private client?: Promise<typeof LogRocket | undefined>;

  start(): void {
    void this.connect();
  }

  measure<T>(event: PerformanceMetric, request: Observable<T>): Observable<T> {
    if (!this.appId) return request;

    return defer(() => {
      const started = performance.now();
      return request.pipe(tap(() => {
        const durationMs = Math.round(performance.now() - started);
        void this.log(event, durationMs);
      }));
    });
  }

  private async log(event: PerformanceMetric, durationMs: number): Promise<void> {
    try {
      const client = await this.connect();
      client?.track(event, { durationMs });
    } catch {
      // Analytics failure must never interrupt a course request.
    }
  }

  private connect(): Promise<typeof LogRocket | undefined> | undefined {
    const appId = this.appId;
    if (!appId) return;

    return this.client ??= import('logrocket').then(({ default: logRocket }) => {
      logRocket.init(appId, {
        dom: { isEnabled: false },
        network: {
          requestSanitizer: (request) => {
            const url = this.timingUrl(request.url);
            if (request.method !== 'GET' || !url) return null;
            return { reqId: request.reqId, method: request.method, url, headers: {} };
          },
          responseSanitizer: (response) => ({
            reqId: response.reqId,
            method: response.method,
            status: response.status,
            url: response.url ? this.timingUrl(response.url) : undefined,
            headers: {},
          }),
        },
        browser: {
          urlSanitizer: (url) => {
            const page = new URL(url, this.document.baseURI);
            return page.origin + page.pathname;
          },
        },
        console: { isEnabled: false },
        shouldCaptureIP: false,
      });
      return logRocket;
    }).catch(() => undefined);
  }

  private timingUrl(rawUrl: string): string | undefined {
    const { origin, pathname } = new URL(rawUrl, this.document.baseURI);
    if (origin !== this.document.location?.origin) return;
    if (pathname === '/api/courses' || pathname === '/api/instructor/earnings') {
      return origin + pathname;
    }
    if (/^\/api\/courses\/\d+$/.test(pathname)) {
      return origin + '/api/courses/detail';
    }
    return undefined;
  }
}
