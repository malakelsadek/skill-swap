import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Refund } from '../../core/models';
import { call } from './api-call';

/** One refund request as the server lists it, with the student's name and the courses on the invoice. */
export interface RefundRow {
  id: number;
  invoiceId: number;
  studentId: number;
  studentName: string;
  reason: string;
  status: Refund['status'];
  date: string;
  total: number;
  courses: string[];
}

/**
 * Refund approvals. The server does the real work in one transaction: it marks the refund approved,
 * the invoice refunded, and adds the refund to each course's department budget.
 * approve / reject return null on success, or the server's message (for example "already decided").
 */
@Injectable({ providedIn: 'root' })
export class RefundService {
  private http = inject(HttpClient);

  readonly rows = signal<RefundRow[]>([]);
  readonly loading = signal(false);
  readonly pendingCount = computed(() => this.rows().filter((r) => r.status === 'pending').length);

  async load(): Promise<string | null> {
    this.loading.set(true);
    const error = await call(this.http.get<{ refunds: RefundRow[] }>('/api/refunds'), (r) => this.rows.set(r.refunds));
    this.loading.set(false);
    return error;
  }

  approve(id: number): Promise<string | null> {
    return this.decide('approve', id);
  }

  reject(id: number): Promise<string | null> {
    return this.decide('reject', id);
  }

  /** Reloads even after an error, so a request somebody else already decided shows its real status. */
  private async decide(action: 'approve' | 'reject', id: number): Promise<string | null> {
    const error = await call(this.http.post(`/api/refunds/${id}/${action}`, {}));
    await this.load();
    return error;
  }
}
