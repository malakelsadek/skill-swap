import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { KEYS } from '../config';
import { serverMessage } from './auth.service';
import { StorageService } from './storage.service';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

/** The course assistant. Laravel holds the AI key and builds the prompt; the history stays in this tab. */
@Injectable({ providedIn: 'root' })
export class ChatService {
  private storage = inject(StorageService);
  private http = inject(HttpClient);

  readonly messages = signal<ChatMessage[]>(this.storage.session.get<ChatMessage[]>(KEYS.chat) ?? []);
  readonly loading = signal(false);
  readonly error = signal('');

  clear(): void {
    this.messages.set([]);
    this.storage.session.remove(KEYS.chat);
    this.error.set('');
  }

  private push(message: ChatMessage): void {
    this.messages.update((list) => [...list, message]);
    this.storage.session.set(KEYS.chat, this.messages());
  }

  async send(text: string): Promise<void> {
    const content = text.trim().slice(0, 2000);
    if (!content || this.loading()) return;
    this.error.set('');
    this.push({ role: 'user', content });
    this.loading.set(true);
    try {
      const { reply } = await firstValueFrom(
        this.http.post<{ reply: string }>('/api/chat', { messages: this.messages().slice(-10) }),
      );
      this.push({ role: 'assistant', content: reply });
    } catch (error) {
      this.error.set(serverMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}
