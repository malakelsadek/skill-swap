import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiInterceptor } from '../../core/api.interceptor';
import { NotifyService } from '../../core/services/notify.service';
import { provideRouter } from '@angular/router';
import { signIn } from '../../testing';
import { CartService } from './cart.service';

describe('CartService', () => {
  let service: CartService;
  let http: HttpTestingController;
  let notify: NotifyService;

  const angular = { id: 1, title: 'Angular Basics', category: 'Programming', price: 25 };
  const js = { id: 2, title: 'JavaScript Basics', category: 'Programming', price: 35 };

  const cartOf = (items: object[], total: number, message?: string) => ({ message, items, count: items.length, total });

  /** Signs in and answers the first load of the cart that follows. */
  async function signInAs(username: string, items: object[] = [], total = 0): Promise<void> {
    signIn(username);
    TestBed.tick();
    http.expectOne('/api/cart').flush(cartOf(items, total));
    await Promise.resolve();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(withInterceptors([apiInterceptor])), provideHttpClientTesting()],
    });
    service = TestBed.inject(CartService);
    http = TestBed.inject(HttpTestingController);
    notify = TestBed.inject(NotifyService);
  });

  afterEach(() => http.verify());

  it('should be created with an empty cart', () => {
    expect(service).toBeTruthy();
    expect(service.cart()).toEqual([]);
    expect(service.total()).toBe(0);
  });

  it('loads the server cart when a student logs in', async () => {
    await signInAs('student1', [angular, js], 60);

    expect(service.cart().length).toBe(2);
    expect(service.total()).toBe(60);
  });

  it('does not ask the server for a cart when nobody or a non-student is logged in', () => {
    TestBed.tick();
    signIn('instructor1');
    TestBed.tick(); // http.verify() fails the test if a request was sent
    expect(service.cart()).toEqual([]);
  });

  it('adds a course and shows the server cart', async () => {
    await signInAs('student1');

    const added = service.add(1);
    const req = http.expectOne('/api/cart');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ courseId: 1 }); // only the id is sent: no price, no total
    req.flush(cartOf([angular], 25, 'Added to your cart'));

    expect(await added).toBeTrue();
    expect(service.cart().length).toBe(1);
    expect(notify.notice()?.text).toBe('Added to your cart'); // the interceptor shows the server's message
  });

  it('shows the server error when a course cannot be added', async () => {
    await signInAs('student1');

    const added = service.add(7);
    http.expectOne('/api/cart').flush({ message: 'You already own this course' }, { status: 422, statusText: 'Unprocessable' });

    expect(await added).toBeFalse();
    expect(service.cart().length).toBe(0);
    expect(notify.notice()).toEqual({ kind: 'error', text: 'You already own this course' });
  });

  it('removes a course', async () => {
    await signInAs('student1', [angular, js], 60);

    const removed = service.remove(1);
    const req = http.expectOne('/api/cart/1');
    expect(req.request.method).toBe('DELETE');
    req.flush(cartOf([js], 35, 'Removed from your cart'));

    expect(await removed).toBeTrue();
    expect(service.cart().map((c) => c.id)).toEqual([2]);
    expect(service.total()).toBe(35);
  });

  it('clears the cart', async () => {
    await signInAs('student1', [angular, js], 60);

    const cleared = service.clear();
    const req = http.expectOne('/api/cart');
    expect(req.request.method).toBe('DELETE');
    req.flush(cartOf([], 0, 'Your cart is empty'));

    expect(await cleared).toBeTrue();
    expect(service.cart().length).toBe(0);
  });

  it('uses the total from the server, never its own sum', async () => {
    await signInAs('student1', [{ ...angular, price: 49.99 }, { ...js, price: 39.99 }], 89.98);

    expect(service.total()).toBe(89.98);
  });

  it('empties its copy when the login ends', async () => {
    await signInAs('student1', [angular], 25);

    signIn('instructor1'); // the login changes: nothing to ask the server
    TestBed.tick();

    expect(service.cart()).toEqual([]);
    expect(service.total()).toBe(0);
  });
});
