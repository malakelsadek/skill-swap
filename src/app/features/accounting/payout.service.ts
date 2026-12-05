import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { call, downloadJson } from './api-call';

export interface PayoutRow {
  instructorId: number;
  instructorName: string;
  sales: number;
  gross: number;
  earned: number;
  platform: number;
}

export interface PayoutReport {
  generatedAt: string;
  rows: PayoutRow[];
  totalGross: number;
  totalEarned: number;
  totalPlatform: number;
}

/** Instructor payouts. The server calculates the revenue share from paid course invoices. */
@Injectable({ providedIn: 'root' })
export class PayoutService {
  private http = inject(HttpClient);

  readonly report = signal<PayoutReport | null>(null);
  readonly loading = signal(false);

  async load(): Promise<string | null> {
    this.loading.set(true);
    const error = await call(this.http.get<PayoutReport>('/api/payouts'), (r) => this.report.set(r));
    this.loading.set(false);
    return error;
  }

  download(): void {
    const report = this.report();
    if (report) downloadJson(report, `instructor-payouts-${report.generatedAt.slice(0, 10)}.json`);
  }
}
