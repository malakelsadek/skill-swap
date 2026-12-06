import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { serverMessage } from '../../core/services/auth.service';
import { CourseService } from '../courses/course.service';

@Component({
  selector: 'app-earnings',
  imports: [RouterLink, DatePipe],
  template: `
    <section class="container">
      <a routerLink="/instructor">&larr; My courses</a>
      <h1>My earnings</h1>
      @if (report()?.data; as data) {
      <p class="muted">Instructor share is {{ data.rate * 100 }}% of every paid course sale. Pending and refunded invoices are excluded.</p>

      <div class="grid stats">
        <div class="card"><p class="label">Paid sales</p><p class="value">{{ data.sales }}</p></div>
        <div class="card"><p class="label">Total sales</p><p class="value">\${{ data.gross.toFixed(2) }}</p></div>
        <div class="card"><p class="label">Instructor earnings</p><p class="value earn">\${{ data.earned.toFixed(2) }}</p></div>
        <div class="card"><p class="label">Platform share</p><p class="value">\${{ data.platform.toFixed(2) }}</p></div>
      </div>

      <h2>Sales</h2>
      @if (data.rows.length) {
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Date</th><th>Course</th><th>Invoice</th><th>Sale price</th><th>Your share</th></tr>
            </thead>
            <tbody>
              @for (r of data.rows; track r.id) {
                <tr>
                  <td>{{ r.date | date: 'dd/MM/yyyy' }}</td>
                  <td>{{ r.courseTitle }}</td>
                  <td>#{{ r.invoiceId }}</td>
                  <td>\${{ r.price.toFixed(2) }}</td>
                  <td>\${{ r.share.toFixed(2) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <div class="card"><p>No paid sales yet. Earnings appear here when students pay for your courses.</p></div>
      }
      } @else if (report()?.error; as error) {
        <p class="error" role="alert">{{ error }}</p>
      } @else {
        <p role="status">Loading earnings…</p>
      }
    </section>
  `,
  styles: `
    .muted { color: var(--muted); }
    .stats { margin: 1rem 0; }
    .label { margin: 0; color: var(--muted); font-size: 0.9rem; }
    .value { margin: 0.2rem 0 0; font-size: 1.5rem; font-weight: 700; color: var(--primary); }
    .earn { color: var(--success); }
  `,
})
export class Earnings {
  readonly report = toSignal(inject(CourseService).earnings().pipe(
    map((data) => ({ data, error: '' })),
    catchError((error: unknown) => of({ data: null, error: serverMessage(error) })),
  ));
}
