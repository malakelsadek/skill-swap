import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PayoutReport, PayoutService } from './payout.service';

const report: PayoutReport = {
  generatedAt: '2026-12-04T20:00:00+00:00',
  rows: [{ instructorId: 5, instructorName: 'Dina Instructor', sales: 1, gross: 69.99, earned: 48.99, platform: 21 }],
  totalGross: 69.99,
  totalEarned: 48.99,
  totalPlatform: 21,
};

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return { svc: TestBed.inject(PayoutService), server: TestBed.inject(HttpTestingController) };
}

describe('PayoutService', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('loads the report the server calculated', async () => {
    const { svc, server } = setup();
    const done = svc.load();
    server.expectOne('/api/payouts').flush(report);
    expect(await done).toBeNull();
    expect(svc.report()?.totalEarned).toBe(48.99);
  });

  it('returns the server message when the accountant is not allowed', async () => {
    const { svc, server } = setup();
    const done = svc.load();
    server.expectOne('/api/payouts').flush({ message: 'You are not allowed to do this' }, { status: 403, statusText: 'Forbidden' });
    expect(await done).toBe('You are not allowed to do this');
    expect(svc.report()).toBeNull();
  });

  it('saves the loaded report as a JSON file, and does nothing before it is loaded', async () => {
    const { svc, server } = setup();
    const click = spyOn(HTMLAnchorElement.prototype, 'click');
    svc.download();
    expect(click).not.toHaveBeenCalled();

    const done = svc.load();
    server.expectOne('/api/payouts').flush(report);
    await done;
    svc.download();
    expect(click).toHaveBeenCalledTimes(1);
  });
});
