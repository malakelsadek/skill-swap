import { TestBed } from '@angular/core/testing';
import { resetSpies } from '../../../testing';
import { signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Checkout } from './checkout';
import { CartService } from '../cart.service';
import { PurchaseService } from '../purchase.service';
import { AuthService } from '../../../core/services/auth.service';
import { SUBSCRIPTION_PRICE } from '../../../core/config';
import { Invoice } from '../../../core/models';

describe('Checkout', () => {
  let plan: string | null;

  const course = { id: 1, title: 'Angular Basics', category: 'Programming', price: 25 };

  const courseInvoice: Invoice = {
    id: 7,
    studentId: 3,
    items: [{ courseId: 1, price: 25 }],
    total: 25,
    date: '2026-11-10T12:00:00.000Z',
    status: 'pending',
    type: 'course'
  };

  const cartServiceMock = {
    cart: signal<(typeof course)[]>([]),
    total: signal(0),
    refresh: jasmine.createSpy()
  };

  const purchaseMock = {
    checkout: jasmine.createSpy(),
    subscribe: jasmine.createSpy(),
    subscription: jasmine.createSpy()
  };

  const authServiceMock = {
    currentUser: signal<{ id: number } | null>({ id: 3 })
  };

  const routerMock = {
    navigate: jasmine.createSpy()
  };

  /** The server's answer: the invoice is paid when the student chose Pay Now. */
  const answer = (type: Invoice['type']) => async (pay: boolean) => ({
    data: { ...courseInvoice, type, items: type === 'course' ? courseInvoice.items : [], status: pay ? 'paid' : 'pending' } as Invoice
  });

  function create() {
    const fixture = TestBed.createComponent(Checkout);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance };
  }

  beforeEach(async () => {
    plan = null;
    resetSpies(cartServiceMock, purchaseMock, routerMock);

    cartServiceMock.cart.set([course]);
    cartServiceMock.total.set(25);
    cartServiceMock.refresh.and.resolveTo(undefined);
    authServiceMock.currentUser.set({ id: 3 });
    purchaseMock.checkout.and.callFake(answer('course'));
    purchaseMock.subscribe.and.callFake(answer('subscription'));
    purchaseMock.subscription.and.resolveTo({ data: { price: SUBSCRIPTION_PRICE, subscription: null } });

    await TestBed.configureTestingModule({
      imports: [Checkout],
      providers: [
        { provide: CartService, useValue: cartServiceMock },
        { provide: PurchaseService, useValue: purchaseMock },
        { provide: AuthService, useValue: authServiceMock },
        { provide: Router, useValue: routerMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: {
                get: jasmine.createSpy().and.callFake(() => plan)
              }
            }
          }
        }
      ]
    }).compileComponents();
  });

  it('should create and refresh the cart', () => {
    const { component } = create();

    expect(component).toBeTruthy();
    expect(cartServiceMock.refresh).toHaveBeenCalled();
  });

  it('Pay Now: asks the server to create and pay the invoice, then reloads the emptied cart', async () => {
    const { fixture, component } = create();
    cartServiceMock.refresh.calls.reset();

    await component.payNow();
    fixture.detectChanges();

    expect(purchaseMock.checkout).toHaveBeenCalledOnceWith(true); // only "pay now": no prices are sent
    expect(cartServiceMock.refresh).toHaveBeenCalled();
    expect(component.result()?.paid).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Payment successful');
  });

  it('Pay Later: creates the invoice but leaves it pending', async () => {
    const { fixture, component } = create();

    await component.payLater();
    fixture.detectChanges();

    expect(purchaseMock.checkout).toHaveBeenCalledOnceWith(false);
    expect(component.result()?.paid).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Invoice created');
  });

  it('should show the server message and keep the cart if the order is refused', async () => {
    purchaseMock.checkout.and.resolveTo({ error: 'You already own "Angular Basics"' });
    const { component } = create();
    cartServiceMock.refresh.calls.reset();

    await component.payNow();

    expect(component.message()).toBe('You already own "Angular Basics"');
    expect(cartServiceMock.refresh).not.toHaveBeenCalled();
    expect(component.result()).toBeNull();
    expect(component.busy()).toBe(false); // the buttons work again
  });

  it('should not check out an empty cart', async () => {
    cartServiceMock.cart.set([]);
    const { component } = create();

    await component.payNow();

    expect(component.message()).toBe('Your cart is empty.');
    expect(purchaseMock.checkout).not.toHaveBeenCalled();
  });

  it('should ask the user to log in if nobody is logged in', async () => {
    authServiceMock.currentUser.set(null);
    const { component } = create();

    await component.payNow();

    expect(component.message()).toBe('Please log in before checkout.');
    expect(purchaseMock.checkout).not.toHaveBeenCalled();
  });

  it('a double click sends only one order', async () => {
    const { component } = create();

    const first = component.payNow();
    const second = component.payNow(); // the first one is still waiting for the server
    await Promise.all([first, second]);

    expect(purchaseMock.checkout).toHaveBeenCalledTimes(1);
  });

  it('subscription: subscribes through the server, uses its price and keeps the cart', async () => {
    plan = 'subscription';
    purchaseMock.subscription.and.resolveTo({ data: { price: 24.5, subscription: null } });
    const { component } = create();
    await Promise.resolve(); // the price answer arrives
    cartServiceMock.refresh.calls.reset();

    await component.payNow();

    expect(component.isSubscription).toBe(true);
    expect(component.subscriptionPrice()).toBe(24.5);
    expect(purchaseMock.subscribe).toHaveBeenCalledOnceWith(true);
    expect(purchaseMock.checkout).not.toHaveBeenCalled();
    expect(cartServiceMock.refresh).not.toHaveBeenCalled();
    expect(component.result()?.paid).toBe(true);
  });

  it('subscription: shows the server message when the student is already subscribed', async () => {
    plan = 'subscription';
    purchaseMock.subscribe.and.resolveTo({ error: 'You already have an active subscription' });
    const { component } = create();

    await component.payNow();

    expect(component.message()).toBe('You already have an active subscription');
    expect(component.result()).toBeNull();
  });
});