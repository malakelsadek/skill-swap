import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { KEYS } from '../config';
import { Role, User } from '../models';
import { StorageService } from './storage.service';

/** What the sign-up form sends. The server keeps only the last 4 card digits and hashes the password. */
export type NewUser = Pick<User, 'username' | 'name' | 'email' | 'picture' | 'preferences'> & {
  password: string;
  cardNumber: string;
  expiry: string;
};

export type ProfileChanges = Partial<Pick<User, 'name' | 'email' | 'picture' | 'preferences'>>;

/** The first validation message from Laravel, or its general message. */
export function serverMessage(error: unknown): string {
  const body = (error as HttpErrorResponse).error;
  const first = Object.values<string[]>(body?.errors ?? {})[0]?.[0];
  return first ?? body?.message ?? 'The server is unavailable. Please try again later.';
}

/**
 * Login state. The real session lives on the server (HttpOnly cookie); this service only mirrors
 * the current user in a signal so pages and guards can read it.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  // Resolved on use: the interceptor injects this service, so injecting HttpClient eagerly would be circular.
  private injector = inject(Injector);
  private storage = inject(StorageService);

  private get http(): HttpClient {
    return this.injector.get(HttpClient);
  }

  readonly currentUser = signal<User | null>(null);
  readonly isLoggedIn = computed(() => this.currentUser() !== null);

  /** Runs before the first page: the server initialises the cookies and tells us who is logged in. */
  async init(): Promise<void> {
    try {
      const { user } = await firstValueFrom(this.http.get<{ user: User | null }>('/api/init'));
      this.setUser(user);
    } catch {
      this.setUser(null); // the interceptor already told the user
    }
  }

  /** Each of these returns null on success, or a message to show on the form. */
  login(username: string, password: string, remember = false): Promise<string | null> {
    return this.send(this.http.post<{ user: User }>('/api/login', { username: username.trim(), password, remember }), (r) =>
      this.setUser(r.user),
    );
  }

  /** Creates a student account (does not log in). */
  register(data: NewUser): Promise<string | null> {
    return this.send(this.http.post('/api/register', data));
  }

  updateProfile(changes: ProfileChanges): Promise<string | null> {
    return this.send(this.http.put<{ user: User }>('/api/profile', changes), (r) => this.setUser(r.user));
  }

  deleteAccount(password: string): Promise<string | null> {
    return this.send(this.http.delete('/api/profile', { body: { password } }), () => this.forget());
  }

  logout(): Promise<string | null> {
    return this.send(this.http.post('/api/logout', {}), () => this.forget());
  }

  /** Drops the local copy of the login (after logout, or when the server session is gone). */
  forget(): void {
    this.currentUser.set(null);
  }

  hasRole(...roles: Role[]): boolean {
    const user = this.currentUser();
    return user !== null && roles.includes(user.role);
  }

  /** Username saved by "remember me" (a cookie set by the server), used to prefill the login form. */
  rememberedUsername(): string {
    return this.storage.cookie.get(KEYS.rememberCookie) ?? '';
  }

  private async send<T>(request: Observable<T>, done?: (body: T) => void): Promise<string | null> {
    try {
      const body = await firstValueFrom(request);
      done?.(body);
      return null;
    } catch (error) {
      return serverMessage(error);
    }
  }

  private setUser(user: User | null): void {
    this.currentUser.set(user);
    if (!user) return;
    // shortcut: pages not yet moved to the API still look names up in the mock users list; remove once they do.
    const users = this.storage.local.get<User[]>(KEYS.users) ?? [];
    this.storage.local.set(KEYS.users, [...users.filter((u) => u.id !== user.id), user]);
  }
}
