import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';

import { Payments } from './payments';
import { PurchaseService } from '../purchase.service';
import { AuthService } from '../../../core/services/auth.service';
import { Payment } from '../../../core/models';
import { resetSpies } from '../../../testing';

describe('Payments', () => {
  let component: Payments;
  let fixture: ComponentFixture<Payments>;

  const currentUser = signal<{ id: number; role: string } | null>({ id: 3, role: 'student' });

  const payments: Payment[] = [
    { id: 2, invoiceId: 5, studentId: 3, amount: 39.99, date: '2026-10-28T10:00:00+00:00' },
    { id: 1, invoiceId: 1, studentId: 3, amount: 69.99, date: '2026-10-20T10:00:00+00:00' }
  ];

  const purchaseMock = {
    payments: jasmine.createSpy()
  };

  /** Starts the page and waits until the payment list has arrived. */
  async function create(): Promise<void> {
    fixture = TestBed.createComponent(Payments);
    component = fixture.componentInstance;
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const text = () => fixture.nativeElement.textContent as string;

  beforeEach(async () => {
    currentUser.set({ id: 3, role: 'student' });
    resetSpies(purchaseMock);
    purchaseMock.payments.and.resolveTo({ data: { payments, total: 109.98 } });

    await TestBed.configureTestingModule({
      imports: [Payments],
      providers: [
        { provide: PurchaseService, useValue: purchaseMock },
        { provide: AuthService, useValue: { currentUser } }
      ]
    }).compileComponents();
  });

  it('should create and load the payments from the server', async () => {
    await create();

    expect(component).toBeTruthy();
    expect(purchaseMock.payments).toHaveBeenCalledTimes(1);
    expect(component.payments().map((p) => p.id)).toEqual([2, 1]);
  });

  it('should show the payments and the total worked out by the server', async () => {
    await create();

    expect(component.totalPaid()).toBe(109.98);
    expect(text()).toContain('Total paid: $109.98');
    expect(text()).toContain('$39.99');
    expect(text()).toContain('#5'); // the invoice of the first payment
  });

  it('should show the empty state when there are no payments', async () => {
    purchaseMock.payments.and.resolveTo({ data: { payments: [], total: 0 } });
    await create();

    expect(component.totalPaid()).toBe(0);
    expect(text()).toContain('No payments yet');
  });

  it('should not ask the server when nobody is logged in', async () => {
    currentUser.set(null);
    await create();

    expect(component.payments()).toEqual([]);
    expect(purchaseMock.payments).not.toHaveBeenCalled();
  });

  it('should show the server message if the payments cannot be loaded', async () => {
    purchaseMock.payments.and.resolveTo({ error: 'The server is unavailable. Please try again later.' });
    await create();

    expect(component.payments()).toEqual([]);
    expect(component.totalPaid()).toBe(0);
    expect(text()).toContain('The server is unavailable');
  });

  it('should format payment dates', async () => {
    await create();
    const date = '2026-11-10T12:00:00.000Z';

    expect(component.formatDate(date)).toBe(new Date(date).toLocaleDateString());
  });
});