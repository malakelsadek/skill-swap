import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { BudgetEntry, Category } from '../../core/models';
import { call } from './api-call';

export interface DepartmentSummary {
  department: Category;
  income: number;
  expenses: number;
  marketing: number;
  refunds: number;
  net: number;
}

/**
 * Department budget (Design, Business, Programming), stored in the database through the API.
 * The server calculates the summary, so the chart and the tables always show the same numbers.
 * Every method that talks to the server returns null on success, or the server's message.
 */
@Injectable({ providedIn: 'root' })
export class BudgetService {
  private http = inject(HttpClient);

  readonly entries = signal<BudgetEntry[]>([]);
  readonly summary = signal<DepartmentSummary[]>([]);
  readonly loading = signal(false);

  async load(): Promise<string | null> {
    this.loading.set(true);
    const error = await call(this.http.get<{ entries: BudgetEntry[]; summary: DepartmentSummary[] }>('/api/budget'), (r) => {
      this.entries.set(r.entries);
      this.summary.set(r.summary);
    });
    this.loading.set(false);
    return error;
  }

  async add(data: Omit<BudgetEntry, 'id'>): Promise<string | null> {
    const error = await call(this.http.post('/api/budget/entries', data));
    if (!error) await this.load();
    return error;
  }

  async remove(id: number): Promise<string | null> {
    const error = await call(this.http.delete(`/api/budget/entries/${id}`));
    if (!error) await this.load();
    return error;
  }
}
