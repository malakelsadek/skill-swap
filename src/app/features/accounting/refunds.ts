import { Component, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RefundService } from './refund.service';

// Component state (error message) = signal here; refund data and decisions = RefundService (API).
// The interceptor already shows "Refund approved / rejected", so this page only shows errors.
@Component({
  selector: 'app-refunds',
  imports: [DecimalPipe],
  template: `
    <section class="wrap">
      <header class="head">
        <h1>Refund approvals</h1>
        <button type="button" class="ghost" (click)="refresh()">Refresh</button>
      </header>
      <p class="muted">{{ svc.pendingCount() }} pending request(s). Approving a refund marks the invoice refunded and adds it to the department budget.</p>
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      @if (svc.loading()) { <p role="status">Loading refund requests...</p> }

      <div class="table-scroll">
        <table>
          <thead><tr><th>Date</th><th>Student</th><th>Invoice</th><th>Courses</th><th>Amount</th><th>Reason</th><th>Status</th><th></th></tr></thead>
          <tbody>
            @for (r of svc.rows(); track r.id) {
              <tr>
                <td data-label="Date">{{ r.date.slice(0, 10) }}</td>
                <td data-label="Student">{{ r.studentName }}</td>
                <td data-label="Invoice">#{{ r.invoiceId }}</td>
                <td data-label="Courses">{{ r.courses.join(', ') }}</td>
                <td data-label="Amount">{{ r.total | number: '1.2-2' }}</td>
                <td data-label="Reason">{{ r.reason }}</td>
                <td data-label="Status"><span class="badge" [class]="r.status">{{ r.status }}</span></td>
                <td class="actions">
                  @if (r.status === 'pending') {
                    <button type="button" (click)="decide(r.id, 'approve')">Approve</button>
                    <button type="button" class="danger" (click)="decide(r.id, 'reject')">Reject</button>
                  }
                </td>
              </tr>
            } @empty {
              @if (!svc.loading()) { <tr><td colspan="8">No refund requests yet.</td></tr> }
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
  styles: `
    .wrap { max-width: 1100px; margin: 0 auto; padding: 16px; }
    .head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .muted { color: #666; }
    .error { color: #d64545; }
    button { padding: 8px 10px; font: inherit; border: 1px solid #2f6fed; border-radius: 6px; cursor: pointer; background: #2f6fed; color: #fff; }
    button.ghost { background: transparent; color: inherit; border-color: #ccc; }
    button.danger { background: #d64545; border-color: #d64545; }
    .table-scroll { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 8px; text-align: left; border-bottom: 1px solid #e5e5e5; }
    .actions { display: flex; gap: 6px; }
    .badge { padding: 2px 8px; border-radius: 999px; font-size: 0.85em; background: #eee; }
    .badge.approved { background: #d8f3e6; } .badge.rejected { background: #fbdcdc; } .badge.pending { background: #fff0cc; }
    @media (max-width: 640px) {
      thead { display: none; }
      tr { display: block; margin-bottom: 12px; border: 1px solid #e5e5e5; border-radius: 8px; }
      td { display: flex; justify-content: space-between; gap: 12px; border: 0; }
      td[data-label]::before { content: attr(data-label); font-weight: 600; }
    }
  `,
})
export class Refunds {
  protected readonly svc = inject(RefundService);
  protected readonly error = signal('');

  constructor() {
    void this.refresh();
  }

  protected async refresh(): Promise<void> {
    this.error.set((await this.svc.load()) ?? '');
  }

  protected async decide(id: number, action: 'approve' | 'reject'): Promise<void> {
    this.error.set((await (action === 'approve' ? this.svc.approve(id) : this.svc.reject(id))) ?? '');
  }
}
