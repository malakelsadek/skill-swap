import { Injectable, signal } from '@angular/core';

export interface Notice {
  kind: 'success' | 'error';
  text: string;
}

/** One feedback message at a time, shown by the app shell. */
@Injectable({ providedIn: 'root' })
export class NotifyService {
  readonly notice = signal<Notice | null>(null);
  private timer?: ReturnType<typeof setTimeout>;

  success(text: string): void {
    this.show({ kind: 'success', text });
  }

  error(text: string): void {
    this.show({ kind: 'error', text });
  }

  dismiss(): void {
    clearTimeout(this.timer);
    this.notice.set(null);
  }

  private show(notice: Notice): void {
    clearTimeout(this.timer);
    this.notice.set(notice);
    this.timer = setTimeout(() => this.notice.set(null), 5000);
  }
}
