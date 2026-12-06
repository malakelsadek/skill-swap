import { Component, inject, signal } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';
import { InvoiceRow, PurchaseService } from '../purchase.service';

@Component({
  selector: 'app-invoices',
  standalone: true,
  imports: [],
  templateUrl: './invoices.html',
  styleUrl: './invoices.css'
})
export class Invoices {
  private purchases = inject(PurchaseService);
  authService = inject(AuthService);

  invoices = signal<InvoiceRow[]>([]);
  loadError = signal('');
  refundMessage = signal('');
  paymentMessage = signal('');
  refundOpenId = signal<number | null>(null); // the invoice whose refund form is open
  busy = signal(false); // true while the server works: stops a double click from sending twice

  constructor() {
    void this.loadInvoices();
  }

  get isStudent(): boolean {
    return this.authService.currentUser()?.role === 'student';
  }

  /** Students get their own invoices, staff get all of them: the server decides, from the login. */
  async loadInvoices(): Promise<void> {
    if (!this.authService.currentUser()) {
      this.invoices.set([]);
      return;
    }

    const outcome = await this.purchases.invoices();

    if (outcome.error !== undefined) {
      this.loadError.set(outcome.error);
      this.invoices.set([]);
      return;
    }

    this.loadError.set('');
    this.invoices.set(outcome.data);
  }

  // A refund can be requested for a paid invoice with no open request. After a rejection the student can ask again.
  canRequestRefund(invoice: InvoiceRow): boolean {
    return invoice.status === 'paid' && (!invoice.refundStatus || invoice.refundStatus === 'rejected');
  }

  // Mark payment (pending -> paid) for an invoice created with "Pay Later"
  async payNow(invoiceId: number): Promise<void> {
    if (!this.isStudent || this.busy()) return;

    this.busy.set(true);
    const outcome = await this.purchases.payInvoice(invoiceId);
    this.busy.set(false);

    if (outcome.error !== undefined) {
      this.paymentMessage.set(outcome.error);
      return;
    }

    this.paymentMessage.set(`Invoice #${invoiceId} paid. Thank you!`);
    await this.loadInvoices();
  }

  openRefund(invoiceId: number): void {
    this.refundMessage.set('');
    this.refundOpenId.set(invoiceId);
  }

  closeRefund(): void {
    this.refundOpenId.set(null);
  }

  async submitRefund(invoiceId: number, reasonInput: HTMLInputElement): Promise<void> {
    const reason = reasonInput.value.trim();

    if (!this.isStudent || this.busy()) return;

    if (!reason) {
      this.refundMessage.set('Please enter a reason for your refund request.');
      return;
    }

    this.busy.set(true);
    const outcome = await this.purchases.requestRefund(invoiceId, reason);
    this.busy.set(false);

    if (outcome.error !== undefined) {
      this.refundMessage.set(outcome.error); // the form stays open so the student can fix the reason
      return;
    }

    this.refundMessage.set('Your refund request has been submitted.');
    this.refundOpenId.set(null);
    reasonInput.value = '';
    await this.loadInvoices();
  }

  formatDate(date: string): string {
    return new Date(date).toLocaleDateString();
  }
}