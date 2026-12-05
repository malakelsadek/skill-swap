import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { Invoice, Payment, Refund } from '../../core/models';
import { serverMessage } from '../../core/services/auth.service';

/** Every call answers with the data, or with the server's message for the form to show. Never both. */
export type Outcome<T> = { data: T; error?: undefined } | { data?: undefined; error: string };

/** An invoice as the list shows it: staff also get the student's name; both get the latest refund request status. */
export interface InvoiceRow extends Invoice {
  studentName?: string | null;
  refundStatus: Refund['status'] | null;
}

export interface Subscription {
  id: number;
  invoiceId: number;
  startsAt: string;
  endsAt: string;
  active: boolean;
}

/** The plan price (set by the server) and the student's running subscription, if any. */
export interface SubscriptionInfo {
  price: number;
  subscription: Subscription | null;
}

/**
 * Everything a student buys: checkout, invoices, payments, refund requests and the subscription.
 * Prices and totals are never sent: the server works them out. The interceptor shows the server's
 * success messages; the error messages come back here for the page to show.
 */
@Injectable({ providedIn: 'root' })
export class PurchaseService {
  private http = inject(HttpClient);

  /** Student: own invoices. Accountant and admin: all of them. */
  invoices(): Promise<Outcome<InvoiceRow[]>> {
    return this.call(this.http.get<{ invoices: InvoiceRow[] }>('/api/invoices'), (body) => body.invoices);
  }

  /** Pay a pending invoice (one made with "Pay later"). */
  payInvoice(invoiceId: number): Promise<Outcome<Invoice>> {
    return this.call(this.http.post<{ invoice: Invoice }>(`/api/invoices/${invoiceId}/pay`, {}), (body) => body.invoice);
  }

  /** Turns the server-side cart into an invoice. `pay: true` also pays it. */
  checkout(pay: boolean): Promise<Outcome<Invoice>> {
    return this.call(this.http.post<{ invoice: Invoice }>('/api/checkout', { pay }), (body) => body.invoice);
  }

  /** The plan price and the current subscription. */
  subscription(): Promise<Outcome<SubscriptionInfo>> {
    return this.call(this.http.get<SubscriptionInfo>('/api/subscription'), (body) => body);
  }

  /** Buys the monthly plan. `pay: true` also pays it, and the confirmation email is sent. */
  subscribe(pay: boolean): Promise<Outcome<Invoice>> {
    return this.call(this.http.post<{ invoice: Invoice }>('/api/subscription', { pay }), (body) => body.invoice);
  }

  /** The student's payments, newest first, and the total the server added up. */
  payments(): Promise<Outcome<{ payments: Payment[]; total: number }>> {
    return this.call(this.http.get<{ payments: Payment[]; total: number }>('/api/payments'), (body) => body);
  }

  requestRefund(invoiceId: number, reason: string): Promise<Outcome<Refund>> {
    return this.call(this.http.post<{ refund: Refund }>('/api/refund-requests', { invoiceId, reason }), (body) => body.refund);
  }

    /** The ids of the courses the logged-in student owns (students only). */
  ownedCourseIds(): Promise<Outcome<number[]>> {
    return this.call(this.http.get<{ courseIds: number[] }>('/api/enrollments'), (body) => body.courseIds);
  }

  private async call<B, T>(request: Observable<B>, pick: (body: B) => T): Promise<Outcome<T>> {
    try {
      return { data: pick(await firstValueFrom(request)) };
    } catch (error) {
      return { error: serverMessage(error) };
    }
  }
}