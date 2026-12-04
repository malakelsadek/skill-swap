import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { USERS_SEED } from '../../core/seed/users.seed';
import { Login } from './login';
import { Signup } from './signup';

function setup() {
  localStorage.clear();
  sessionStorage.clear();
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
}

const server = () => TestBed.inject(HttpTestingController);
const tick = () => new Promise((resolve) => setTimeout(resolve));
const user = { ...USERS_SEED[2], username: 'newbie' };

const validSignup = {
  username: 'newbie',
  name: 'New Bie',
  email: 'newbie@test.dev',
  password: 'Secret123',
  cardNumber: '4111 1111 1111 1234',
  expiry: '12/29',
};

describe('Signup form', () => {
  const make = () => {
    setup();
    return TestBed.createComponent(Signup).componentInstance;
  };

  it('is invalid when empty', () => {
    expect(make().form.valid).toBe(false);
  });

  it('accepts a fully valid form', () => {
    const page = make();
    page.form.setValue(validSignup);
    expect(page.form.valid).toBe(true);
  });

  for (const [field, value] of [
    ['email', 'not-an-email'],
    ['password', 'short1'],
    ['password', 'nodigitshere'],
    ['cardNumber', '1234'],
    ['expiry', '13/29'],
  ]) {
    it(`rejects a bad ${field} (${value})`, () => {
      const page = make();
      page.form.setValue({ ...validSignup, [field]: value });
      expect(page.form.valid).toBe(false);
    });
  }

  it('sends the account to the server, then logs in, without storing the card', async () => {
    const page = make();
    spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    page.form.setValue(validSignup);
    const done = page.submit();
    const register = server().expectOne('/api/register');
    expect(register.request.body.cardNumber).toBe('4111 1111 1111 1234');
    register.flush({});
    await tick();
    server().expectOne('/api/login').flush({ user });
    await done;
    expect(TestBed.inject(AuthService).currentUser()?.username).toBe('newbie');
    expect(JSON.stringify(localStorage)).not.toContain('4111');
  });

  it('shows the server error for a taken username', async () => {
    const page = make();
    page.form.setValue({ ...validSignup, username: 'student1' });
    const done = page.submit();
    server()
      .expectOne('/api/register')
      .flush({ errors: { username: ['The username has already been taken.'] } }, { status: 422, statusText: 'Unprocessable' });
    await done;
    expect(page.error()).toBe('The username has already been taken.');
  });
});

describe('Login form', () => {
  const make = () => {
    setup();
    return TestBed.createComponent(Login).componentInstance;
  };

  it('requires username and password', () => {
    expect(make().form.valid).toBe(false);
  });

  it('shows an error for a wrong password', async () => {
    const page = make();
    page.form.patchValue({ username: 'student1', password: 'nope' });
    const done = page.submit();
    server().expectOne('/api/login').flush({ message: 'Wrong username or password' }, { status: 401, statusText: 'Unauthorized' });
    await done;
    expect(page.error()).toBe('Wrong username or password');
  });

  it('logs in and goes home', async () => {
    const page = make();
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    page.form.patchValue({ username: 'student1', password: 'Pass1234' });
    const done = page.submit();
    server().expectOne('/api/login').flush({ user: USERS_SEED[2] });
    await done;
    expect(TestBed.inject(AuthService).isLoggedIn()).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/');
  });
});
