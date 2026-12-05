import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RefundRow, RefundService } from './refund.service';

const row = (id: number, status: RefundRow['status']): RefundRow => ({
  id, invoiceId: id + 4, studentId: 3, studentName: 'Sara Student', reason: 'Changed my mind',
  status, date: '2026-10-30T10:00:00+00:00', total: 39.99, courses: ['Motion Graphics Basics'],
});
const tick = () => new Promise((resolve) => setTimeout(resolve));

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return { svc: TestBed.inject(RefundService), server: TestBed.inject(HttpTestingController) };
}

describe('RefundService', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('loads the requests and counts the pending ones', async () => {
    const { svc, server } = setup();
    const done = svc.load();
    server.expectOne('/api/refunds').flush({ refunds: [row(1, 'pending'), row(2, 'approved')] });
    await done;
    expect(svc.rows().length).toBe(2);
    expect(svc.pendingCount()).toBe(1);
  });

  it('approves on the server and then reloads the list', async () => {
    const { svc, server } = setup();
    const done = svc.approve(1);
    server.expectOne({ method: 'POST', url: '/api/refunds/1/approve' }).flush({ message: 'Refund approved' });
    await tick();
    server.expectOne('/api/refunds').flush({ refunds: [row(1, 'approved')] });
    expect(await done).toBeNull();
    expect(svc.pendingCount()).toBe(0);
  });

  it('rejects on the server', async () => {
    const { svc, server } = setup();
    const done = svc.reject(1);
    server.expectOne({ method: 'POST', url: '/api/refunds/1/reject' }).flush({ message: 'Refund rejected' });
    await tick();
    server.expectOne('/api/refunds').flush({ refunds: [row(1, 'rejected')] });
    expect(await done).toBeNull();
  });

  it('returns the server message and shows the real status when it was already decided', async () => {
    const { svc, server } = setup();
    const done = svc.approve(1);
    server.expectOne('/api/refunds/1/approve').flush({ message: 'This request was already decided' }, { status: 409, statusText: 'Conflict' });
    await tick();
    server.expectOne('/api/refunds').flush({ refunds: [row(1, 'approved')] });
    expect(await done).toBe('This request was already decided');
    expect(svc.rows()[0].status).toBe('approved');
  });
});
