import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';

import { Invoices } from './invoices';
import { InvoiceRow, PurchaseService } from '../purchase.service';
import { AuthService } from '../../../core/services/auth.service';
import { resetSpies } from '../../../testing';

describe('Invoices', () => {
  let component: Invoices;
  let fixture: ComponentFixture<Invoices>;

  const currentUser = signal<{ id: number; role: string } | null>({ id: 3, role: 'student' });

  const row = (id: number, status: InvoiceRow['status'], refundStatus: InvoiceRow['refundStatus'] = null): InvoiceRow => ({
    id,
    studentId: 3,
    studentName: 'Sara Student',
    items: [{ courseId: 1, price: 25 }],
    total: 25,
    date: '2026-11-10T12:00:00+00:00',
    status,
    type: 'course',
    refundStatus
  });

  const purchaseMock = {
    invoices: jasmine.createSpy(),
    payInvoice: jasmine.createSpy(),
    requestRefund: jasmine.createSpy()
  };

  /** Starts the page and waits until the invoice list has arrived. */
  async function create(): Promise<void> {
    fixture = TestBed.createComponent(Invoices);
    component = fixture.componentInstance;
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const text = () => fixture.nativeElement.textContent as string;
  const buttons = () => Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button')).map((b) => b.textContent!.trim());

  beforeEach(async () => {
    currentUser.set({ id: 3, role: 'student' });
    resetSpies(purchaseMock);
    purchaseMock.invoices.and.resolveTo({ data: [row(7, 'pending'), row(5, 'paid', 'pending'), row(1, 'paid')] });
    purchaseMock.payInvoice.and.resolveTo({ data: row(7, 'paid') });
    purchaseMock.requestRefund.and.resolveTo({ data: { id: 9 } });

    await TestBed.configureTestingModule({
      imports: [Invoices],
      providers: [
        { provide: PurchaseService, useValue: purchaseMock },
        { provide: AuthService, useValue: { currentUser } }
      ]
    }).compileComponents();
  });

  it('should create and load the invoices from the server', async () => {
    await create();

    expect(component).toBeTruthy();
    expect(purchaseMock.invoices).toHaveBeenCalledTimes(1);
    expect(component.invoices().map((i) => i.id)).toEqual([7, 5, 1]);
  });

  it('should show the status of the latest refund request on each invoice', async () => {
    await create();

    expect(text()).toContain('pending'); // invoice 5 has a pending request
    expect(text()).toContain('My Invoices');
  });

  it('should show the student name to staff', async () => {
    currentUser.set({ id: 2, role: 'accountant' });
    await create();

    expect(text()).toContain('All Invoices');
    expect(text()).toContain('Sara Student');
    expect(buttons()).not.toContain('Pay Now'); // staff cannot pay or request refunds
    expect(buttons()).not.toContain('Request Refund');
  });

  it('should offer Pay Now only on pending invoices and Request Refund only where allowed', async () => {
    await create();

    expect(buttons().filter((b) => b === 'Pay Now').length).toBe(1); // invoice 7
    expect(buttons().filter((b) => b === 'Request Refund').length).toBe(1); // invoice 1: invoice 5 already has a request
  });

  it('should not ask the server when nobody is logged in', async () => {
    currentUser.set(null);
    await create();

    expect(component.invoices()).toEqual([]);
    expect(purchaseMock.invoices).not.toHaveBeenCalled();
  });

  it('should show the server message if the invoices cannot be loaded', async () => {
    purchaseMock.invoices.and.resolveTo({ error: 'The server is unavailable. Please try again later.' });
    await create();

    expect(component.invoices()).toEqual([]);
    expect(text()).toContain('The server is unavailable');
  });

  it('should only allow a refund request on paid invoices without an open request', async () => {
    await create();

    expect(component.canRequestRefund(row(5, 'pending'))).toBe(false);
    expect(component.canRequestRefund(row(5, 'refunded'))).toBe(false);
    expect(component.canRequestRefund(row(5, 'paid'))).toBe(true);
    expect(component.canRequestRefund(row(5, 'paid', 'pending'))).toBe(false);
    expect(component.canRequestRefund(row(5, 'paid', 'approved'))).toBe(false);
    expect(component.canRequestRefund(row(5, 'paid', 'rejected'))).toBe(true); // may ask again
  });

  it('should open and close the refund form', async () => {
    await create();

    component.openRefund(5);
    expect(component.refundOpenId()).toBe(5);

    component.closeRefund();
    expect(component.refundOpenId()).toBeNull();
  });

  it('should submit a refund request, close the form and reload the list', async () => {
    await create();
    component.openRefund(1);
    purchaseMock.invoices.calls.reset();
    const reasonInput = { value: '  Incorrect course  ' } as HTMLInputElement;

    await component.submitRefund(1, reasonInput);

    expect(purchaseMock.requestRefund).toHaveBeenCalledOnceWith(1, 'Incorrect course');
    expect(component.refundMessage()).toBe('Your refund request has been submitted.');
    expect(component.refundOpenId()).toBeNull();
    expect(reasonInput.value).toBe('');
    expect(purchaseMock.invoices).toHaveBeenCalledTimes(1);
  });

  it('should reject an empty refund reason without asking the server', async () => {
    await create();

    await component.submitRefund(1, { value: '   ' } as HTMLInputElement);

    expect(purchaseMock.requestRefund).not.toHaveBeenCalled();
    expect(component.refundMessage()).toBe('Please enter a reason for your refund request.');
  });

  it('should show the server message and keep the form open when a refund request is refused', async () => {
    purchaseMock.requestRefund.and.resolveTo({ error: 'A refund was already requested for this invoice' });
    await create();
    component.openRefund(1);

    await component.submitRefund(1, { value: 'Wrong course' } as HTMLInputElement);

    expect(component.refundMessage()).toBe('A refund was already requested for this invoice');
    expect(component.refundOpenId()).toBe(1);
  });

  it('should pay a pending invoice and reload the list', async () => {
    await create();
    purchaseMock.invoices.calls.reset();

    await component.payNow(7);

    expect(purchaseMock.payInvoice).toHaveBeenCalledOnceWith(7);
    expect(component.paymentMessage()).toBe('Invoice #7 paid. Thank you!');
    expect(purchaseMock.invoices).toHaveBeenCalledTimes(1);
  });

  it('should show the server message when paying fails', async () => {
    purchaseMock.payInvoice.and.resolveTo({ error: 'This invoice is not waiting for payment' });
    await create();

    await component.payNow(7);

    expect(component.paymentMessage()).toBe('This invoice is not waiting for payment');
  });

  it('a double click on Pay Now pays once', async () => {
    await create();

    await Promise.all([component.payNow(7), component.payNow(7)]);

    expect(purchaseMock.payInvoice).toHaveBeenCalledTimes(1);
  });

  it('should not let staff pay invoices or request refunds', async () => {
    currentUser.set({ id: 2, role: 'accountant' });
    await create();

    await component.payNow(7);
    await component.submitRefund(1, { value: 'Wrong course' } as HTMLInputElement);

    expect(purchaseMock.payInvoice).not.toHaveBeenCalled();
    expect(purchaseMock.requestRefund).not.toHaveBeenCalled();
  });

  it('should format invoice dates', async () => {
    await create();
    const date = '2026-11-10T12:00:00.000Z';

    expect(component.formatDate(date)).toBe(new Date(date).toLocaleDateString());
  });
});