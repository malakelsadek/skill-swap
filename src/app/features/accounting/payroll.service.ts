import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Staff } from '../../core/models';
import { call, downloadJson } from './api-call';
import { MonthlyReport } from './payroll.model';

const round2 = (n: number) => Math.round(n * 100) / 100;

export function calcNet(s: Pick<Staff, 'baseSalary' | 'allowances' | 'deductions'>): number {
  return round2(s.baseSalary + s.allowances - s.deductions);
}

/**
 * Staff payroll, stored in the database through the API (accountant and admin only).
 * State strategy: one signal holds the list so the table and the total update together.
 * Every method that talks to the server returns null on success, or the server's message.
 */
@Injectable({ providedIn: 'root' })
export class PayrollService {
  private http = inject(HttpClient);

  readonly staff = signal<Staff[]>([]);
  readonly loading = signal(false);
  readonly total = computed(() => round2(this.staff().reduce((sum, s) => sum + calcNet(s), 0)));

  async load(): Promise<string | null> {
    this.loading.set(true);
    const error = await call(this.http.get<{ staff: Staff[] }>('/api/staff'), (r) => this.staff.set(r.staff));
    this.loading.set(false);
    return error;
  }

  add(data: Omit<Staff, 'id'>): Promise<string | null> {
    return call(this.http.post<{ staff: Staff }>('/api/staff', data), (r) => this.staff.update((list) => [...list, r.staff]));
  }

  update(member: Staff): Promise<string | null> {
    const { id, ...data } = member;
    return call(this.http.put<{ staff: Staff }>(`/api/staff/${id}`, data), (r) =>
      this.staff.update((list) => list.map((s) => (s.id === id ? r.staff : s))),
    );
  }

  remove(id: number): Promise<string | null> {
    return call(this.http.delete(`/api/staff/${id}`), () => this.staff.update((list) => list.filter((s) => s.id !== id)));
  }

  /** Asks the server for the month's salary report and saves it as a JSON file. */
  downloadReport(month: string): Promise<string | null> {
    return call(this.http.get<MonthlyReport>('/api/payroll/report', { params: { month } }), (report) =>
      downloadJson(report, `salary-report-${month}.json`),
    );
  }
}
