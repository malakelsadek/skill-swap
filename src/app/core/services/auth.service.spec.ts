import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { signIn } from '../../testing';
import { apiInterceptor } from '../api.interceptor';
import { authGuard, roleGuard } from '../guards/auth.guard';
import { KEYS } from '../config';
import { User } from '../models';
import { USERS_SEED } from '../seed/users.seed';
import { AuthService, NewUser } from './auth.service';
import { NotifyService } from './notify.service';
import { StorageService } from './storage.service';

const sara = USERS_SEED.find((u) => u.username === 'student1')!;

const newUser: NewUser = {
  username: 'newbie',
  name: 'New Bie',
  email: 'newbie@test.dev',
  picture: '',
  password: 'Secret123',
  cardNumber: '4111 1111 1111 1234',
  expiry: '01/30',
  preferences: { theme: 'light', favoriteCategories: [], sound: true },
};

function setup() {
  localStorage.clear();
  sessionStorage.clear();
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(withInterceptors([apiInterceptor])), provideHttpClientTesting()],
  });
  return {
    auth: TestBed.inject(AuthService),
    server: TestBed.inject(HttpTestingController),
    notify: TestBed.inject(NotifyService),
  };
}

describe('AuthService', () => {
  afterEach(() => TestBed.inject(NotifyService).dismiss());

  it('restores the login from the server on start', async () => {
    const { auth, server } = setup();
    const done = auth.init();
    server.expectOne('/api/init').flush({ user: sara });
    await done;
    expect(auth.currentUser()?.username).toBe('student1');
  });

  it('sends the trimmed username and the remember choice', () => {
    const { auth, server } = setup();
    void auth.login(' student1 ', 'Pass1234', true);
    expect(server.expectOne('/api/login').request.body).toEqual({ username: 'student1', password: 'Pass1234', remember: true });
  });

  it('logs in, shows the server message and keeps the user for pages not yet on the API', async () => {
    const { auth, server, notify } = setup();
    const done = auth.login('student1', 'Pass1234');
    server.expectOne('/api/login').flush({ message: 'Welcome back', user: sara });
    expect(await done).toBeNull();
    expect(auth.currentUser()?.role).toBe('student');
    expect(notify.notice()).toEqual({ kind: 'success', text: 'Welcome back' });
    expect(TestBed.inject(StorageService).local.get<User[]>(KEYS.users)?.[0].username).toBe('student1');
  });

  it('returns the server message for a wrong password', async () => {
    const { auth, server } = setup();
    const done = auth.login('student1', 'wrong');
    server.expectOne('/api/login').flush({ message: 'Wrong username or password' }, { status: 401, statusText: 'Unauthorized' });
    expect(await done).toBe('Wrong username or password');
    expect(auth.isLoggedIn()).toBe(false);
  });

  it('returns the first validation error from register', async () => {
    const { auth, server } = setup();
    const done = auth.register(newUser);
    server
      .expectOne('/api/register')
      .flush({ errors: { username: ['The username has already been taken.'] } }, { status: 422, statusText: 'Unprocessable' });
    expect(await done).toBe('The username has already been taken.');
  });

  it('logs out only when the server agrees', async () => {
    const { auth, server, notify } = setup();
    signIn('student1');
    const failed = auth.logout();
    server.expectOne('/api/logout').flush(null, { status: 500, statusText: 'Error' });
    await failed;
    expect(auth.isLoggedIn()).toBe(true);
    expect(notify.notice()?.text).toContain('unavailable');

    const done = auth.logout();
    server.expectOne('/api/logout').flush({ message: 'Logged out' });
    await done;
    expect(auth.isLoggedIn()).toBe(false);
  });

  it('forgets the user when the server session has ended', async () => {
    const { auth, server } = setup();
    spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    signIn('student1');
    const done = auth.updateProfile({ name: 'X' });
    server.expectOne('/api/profile').flush({ message: 'Unauthenticated.' }, { status: 401, statusText: 'Unauthorized' });
    await done;
    expect(auth.isLoggedIn()).toBe(false);
  });

  it('sends the password when deleting the account', async () => {
    const { auth, server } = setup();
    signIn('student1');
    const done = auth.deleteAccount('Pass1234');
    const call = server.expectOne('/api/profile');
    expect(call.request.method).toBe('DELETE');
    expect(call.request.body).toEqual({ password: 'Pass1234' });
    call.flush({ message: 'Account deleted' });
    await done;
    expect(auth.isLoggedIn()).toBe(false);
  });
});

describe('guards', () => {
  const run = (guard: ReturnType<typeof roleGuard>) =>
    TestBed.runInInjectionContext(() => guard({} as never, { url: '/secret' } as never));
  const target = (r: unknown) => TestBed.inject(Router).serializeUrl(r as UrlTree);

  it('authGuard sends visitors to login with a return url', () => {
    setup();
    expect(target(run(authGuard))).toBe('/login?returnUrl=%2Fsecret');
  });

  it('authGuard lets a logged-in user through', () => {
    setup();
    signIn('student1');
    expect(run(authGuard)).toBe(true);
  });

  it('roleGuard allows the right role and sends the wrong role to /forbidden', () => {
    setup();
    signIn('student1');
    expect(run(roleGuard('student'))).toBe(true);
    expect(target(run(roleGuard('accountant', 'admin')))).toBe('/forbidden');
  });

  it('roleGuard sends visitors to login', () => {
    setup();
    expect(target(run(roleGuard('admin')))).toBe('/login?returnUrl=%2Fsecret');
  });
});
