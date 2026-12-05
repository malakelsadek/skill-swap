import { Component, inject, signal } from '@angular/core';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { CartService } from '../cart.service';
import { PurchaseService } from '../purchase.service';
import { AuthService } from '../../../core/services/auth.service';
import { SUBSCRIPTION_PRICE } from '../../../core/config';
import { Invoice } from '../../../core/models';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './checkout.html',
  styleUrl: './checkout.css'
})
export class Checkout {
  private cartService = inject(CartService);
  private purchases = inject(PurchaseService);
  private authService = inject(AuthService);
  private route = inject(ActivatedRoute);

  cart = this.cartService.cart;
  total = this.cartService.total;

  isSubscription = this.route.snapshot.queryParamMap.get('plan') === 'subscription';
  subscriptionPrice = signal(SUBSCRIPTION_PRICE); // replaced by the server's price as soon as it arrives

  message = signal('');
  busy = signal(false); // true while the server works: stops a double click from sending two orders

  // Set after the order is placed: the invoice, and whether it was paid or left pending
  result = signal<{ invoice: Invoice; paid: boolean } | null>(null);

  constructor() {
    void this.cartService.refresh(); // pick up courses added from the course page
    if (this.isSubscription) void this.loadPrice();
  }

  payNow(): Promise<void> {
    return this.placeOrder(true);
  }

  payLater(): Promise<void> {
    return this.placeOrder(false);
  }

  private async loadPrice(): Promise<void> {
    const { data } = await this.purchases.subscription();
    if (data) this.subscriptionPrice.set(data.price);
  }

  private async placeOrder(payNow: boolean): Promise<void> {
    if (this.busy()) return;

    if (!this.authService.currentUser()) {
      this.message.set('Please log in before checkout.');
      return;
    }

    if (!this.isSubscription && this.cart().length === 0) {
      this.message.set('Your cart is empty.');
      return;
    }

    this.message.set('');
    this.busy.set(true);
    // The server reads the cart and the prices itself: only "pay now or later" is sent.
    const outcome = this.isSubscription ? await this.purchases.subscribe(payNow) : await this.purchases.checkout(payNow);
    this.busy.set(false);

    if (outcome.error !== undefined) {
      this.message.set(outcome.error);
      return;
    }

    if (!this.isSubscription) await this.cartService.refresh(); // the server emptied the cart: the items now live on the invoice
    this.result.set({ invoice: outcome.data, paid: outcome.data.status === 'paid' });
  }
}