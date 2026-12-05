import { Component, inject, signal } from '@angular/core';
import { Payment } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { PurchaseService } from '../purchase.service';

@Component({
  selector: 'app-payments',
  standalone: true,
  imports: [],
  templateUrl: './payments.html',
  styleUrl: './payments.css'
})
export class Payments {
  private purchases = inject(PurchaseService);
  private authService = inject(AuthService);

  payments = signal<Payment[]>([]);
  totalPaid = signal(0); // added up by the server, in cents, so it has no rounding errors
  loadError = signal('');

  constructor() {
    void this.loadPayments();
  }

  async loadPayments(): Promise<void> {
    if (!this.authService.currentUser()) {
      this.payments.set([]);
      this.totalPaid.set(0);
      return;
    }

    const outcome = await this.purchases.payments();

    if (outcome.error !== undefined) {
      this.loadError.set(outcome.error);
      this.payments.set([]);
      this.totalPaid.set(0);
      return;
    }

    this.loadError.set('');
    this.payments.set(outcome.data.payments);
    this.totalPaid.set(outcome.data.total);
  }

  formatDate(date: string): string {
    return new Date(date).toLocaleDateString();
  }
}