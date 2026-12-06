import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { Course } from '../../core/models';
import { AuthService, serverMessage } from '../../core/services/auth.service';
import { NotifyService } from '../../core/services/notify.service';

/** What the server keeps for each cart line. Prices always come from the server. */
export type CartItem = Pick<Course, 'id' | 'title' | 'category' | 'price'>;

interface CartResponse {
  items: CartItem[];
  count: number;
  total: number;
}

/**
 * The shopping cart. It lives on the server (in the login session): this service only shows a copy of it.
 * The success messages ("Added to your cart") are shown by the interceptor; 422 errors are shown here.
 */
@Injectable({ providedIn: 'root' })
export class CartService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private notify = inject(NotifyService);

  private state = signal<{ items: CartItem[]; total: number }>({ items: [], total: 0 });

  readonly cart = computed(() => this.state().items);
  readonly total = computed(() => this.state().total);

  constructor() {
    // Load the cart when a student logs in, and empty the copy when the login ends.
    effect(() => {
      this.auth.currentUser();
      untracked(() => void this.refresh());
    });
  }

  /** Reads the cart from the server (students only; everybody else has no cart). */
  async refresh(): Promise<void> {
    if (this.auth.currentUser()?.role !== 'student') {
      this.state.set({ items: [], total: 0 });
      return;
    }
    try {
      this.apply(await firstValueFrom(this.http.get<CartResponse>('/api/cart')));
    } catch {
      // the interceptor already told the user
    }
  }

  /** Returns true when the server added the course. */
  add(courseId: number): Promise<boolean> {
    return this.change(this.http.post<CartResponse>('/api/cart', { courseId }));
  }

  remove(courseId: number): Promise<boolean> {
    return this.change(this.http.delete<CartResponse>(`/api/cart/${courseId}`));
  }

  clear(): Promise<boolean> {
    return this.change(this.http.delete<CartResponse>('/api/cart'));
  }

  private async change(request: Observable<CartResponse>): Promise<boolean> {
    try {
      this.apply(await firstValueFrom(request));
      return true;
    } catch (error) {
      if ((error as { status?: number }).status === 422) this.notify.error(serverMessage(error)); // the interceptor skips 422
      return false;
    }
  }

  private apply(response: CartResponse): void {
    this.state.set({ items: response.items, total: response.total });
  }
}
