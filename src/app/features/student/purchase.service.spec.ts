import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Invoice, Payment, Refund } from '../../core/models';
import { PurchaseService } from './purchase.service';

describe('PurchaseService', () => {
  let service: PurchaseService;
  let http: HttpTestingController;

  const invoice: Invoice = {
    id: 7,
    studentId: 3,
    items: [{ courseId: 1, price: 25 }],
    total: 25,
    date: '2026-11-10T12:00:00+00:00',
    status: 'pending',
    type: 'course',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(PurchaseService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the invoices', async () => {
    const result = service.invoices();
    const req = http.expectOne('/api/invoices');
    expect(req.request.method).toBe('GET');
    req.flush({ invoices: [{ ...invoice, studentName: 'Sara Student', refundStatus: null }] });

    const { data, error } = await result;
    expect(error).toBeUndefined();
    expect(data?.length).toBe(1);
    expect(data?.[0].refundStatus).toBeNull();
  });

  it('checks out the cart without sending any price', async () => {
    const result = service.checkout(true);
    const req = http.expectOne('/api/checkout');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ pay: true }); // the server reads the cart and the prices
    req.flush({ message: 'Payment successful', invoice: { ...invoice, status: 'paid' } });

    expect((await result).data?.status).toBe('paid');
  });

  it('returns the server message when checkout is refused', async () => {
    const result = service.checkout(false);
    http.expectOne('/api/checkout').flush({ message: 'Your cart is empty' }, { status: 422, statusText: 'Unprocessable' });

    const outcome = await result;
    expect(outcome.data).toBeUndefined();
    expect(outcome.error).toBe('Your cart is empty');
  });

  it('pays a pending invoice', async () => {
    const result = service.payInvoice(7);
    const req = http.expectOne('/api/invoices/7/pay');
    expect(req.request.method).toBe('POST');
    req.flush({ message: 'Payment successful', invoice: { ...invoice, status: 'paid' } });

    expect((await result).data?.status).toBe('paid');
  });

  it('returns the server message when an invoice cannot be paid', async () => {
    const result = service.payInvoice(7);
    http.expectOne('/api/invoices/7/pay').flush({ message: 'This invoice is not waiting for payment' }, { status: 422, statusText: 'Unprocessable' });

    expect((await result).error).toBe('This invoice is not waiting for payment');
  });

  it('loads the plan price and the current subscription', async () => {
    const result = service.subscription();
    http.expectOne('/api/subscription').flush({ price: 19.99, subscription: null });

    const { data } = await result;
    expect(data?.price).toBe(19.99);
    expect(data?.subscription).toBeNull();
  });

  it('subscribes without sending a price', async () => {
    const result = service.subscribe(true);
    const req = http.expectOne('/api/subscription');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ pay: true });
    req.flush({ message: 'You are subscribed', invoice: { ...invoice, items: [], total: 19.99, status: 'paid', type: 'subscription' }, subscription: null });

    expect((await result).data?.type).toBe('subscription');
  });

  it('returns the server message when the student already has a subscription', async () => {
    const result = service.subscribe(true);
    http.expectOne('/api/subscription').flush({ message: 'You already have an active subscription' }, { status: 422, statusText: 'Unprocessable' });

    expect((await result).error).toBe('You already have an active subscription');
  });

  it('loads the payments with the total from the server', async () => {
    const payment: Payment = { id: 1, invoiceId: 7, studentId: 3, amount: 25, date: '2026-11-10T12:00:00+00:00' };
    const result = service.payments();
    http.expectOne('/api/payments').flush({ payments: [payment], total: 25 });

    const { data } = await result;
    expect(data?.payments.length).toBe(1);
    expect(data?.total).toBe(25);
  });

  it('loads the ids of the owned courses', async () => {
    const result = service.ownedCourseIds();
    const req = http.expectOne('/api/enrollments');
    expect(req.request.method).toBe('GET');
    req.flush({ courseIds: [3, 7] });

    expect((await result).data).toEqual([3, 7]);
  });

  it('sends a refund request', async () => {
    const refund: Refund = { id: 2, invoiceId: 7, studentId: 3, reason: 'Wrong course', status: 'pending', date: '2026-11-11T12:00:00+00:00' };
    const result = service.requestRefund(7, 'Wrong course');
    const req = http.expectOne('/api/refund-requests');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ invoiceId: 7, reason: 'Wrong course' });
    req.flush({ message: 'Refund requested. An accountant will review it.', refund });

    expect((await result).data?.status).toBe('pending');
  });

  it('shows the first validation message from the server', async () => {
    const result = service.requestRefund(7, 'abc');
    http.expectOne('/api/refund-requests').flush(
      { message: 'The reason field must be at least 5 characters.', errors: { reason: ['The reason field must be at least 5 characters.'] } },
      { status: 422, statusText: 'Unprocessable' },
    );

    expect((await result).error).toBe('The reason field must be at least 5 characters.');
  });

  it('gives a friendly message when the server cannot be reached', async () => {
    const result = service.invoices();
    http.expectOne('/api/invoices').error(new ProgressEvent('error'));

    expect((await result).error).toBe('The server is unavailable. Please try again later.');
  });
});