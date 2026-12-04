import { TestBed } from '@angular/core/testing';
import { USERS_SEED } from './core/seed/users.seed';
import { AuthService } from './core/services/auth.service';

/** Clears the call history of every Jasmine spy inside the given (possibly nested) mock objects. */
export function resetSpies(...mocks: object[]): void {
  const reset = (value: unknown): void => {
    if (typeof value === 'function' && 'calls' in value) (value as jasmine.Spy).calls.reset();
    else if (value && typeof value === 'object') Object.values(value).forEach(reset);
  };
  mocks.forEach(reset);
}

/** Puts a demo user into AuthService without a server. */
export function signIn(username: string): void {
  const user = USERS_SEED.find((u) => u.username === username)!;
  TestBed.inject(AuthService).currentUser.set(user);
}
