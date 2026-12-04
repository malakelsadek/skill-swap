import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Staff } from '../../core/models';
import { PayrollService, calcNet } from './payroll.service';

const nour: Staff = { id: 1, name: 'Nour Hassan', role: 'Support Lead', baseSalary: 12000, allowances: 1500, deductions: 700 };
const hady: Staff = { id: 2, name: 'Hady Samir', role: 'Platform Engineer', baseSalary: 18000, allowances: 2500, deductions: 1200 };

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return { svc: TestBed.inject(PayrollService), server: TestBed.inject(HttpTestingController) };
}

async function loaded() {
  const ctx = setup();
  const done = ctx.svc.load();
  ctx.server.expectOne('/api/staff').flush({ staff: [nour, hady] });
  await done;
  return ctx;
}

describe('calcNet', () => {
  it('adds allowances and subtracts deductions', () => {
    expect(calcNet({ baseSalary: 10000, allowances: 1500, deductions: 700 })).toBe(10800);
  });

  it('rounds to cents', () => {
    expect(calcNet({ baseSalary: 100.105, allowances: 0, deductions: 0 })).toBe(100.11);
  });
});

describe('PayrollService', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('loads the staff list and totals the net pay', async () => {
    const { svc } = await loaded();
    expect(svc.staff().length).toBe(2);
    expect(svc.total()).toBe(12800 + 19300);
    expect(svc.loading()).toBeFalse();
  });

  it('adds a member and appends what the server saved', async () => {
    const { svc, server } = await loaded();
    const done = svc.add({ name: 'New', role: 'QA', baseSalary: 5000, allowances: 0, deductions: 0 });
    const request = server.expectOne({ method: 'POST', url: '/api/staff' });
    expect(request.request.body.name).toBe('New');
    request.flush({ message: 'Staff member added', staff: { id: 3, name: 'New', role: 'QA', baseSalary: 5000, allowances: 0, deductions: 0 } });
    expect(await done).toBeNull();
    expect(svc.staff().map((s) => s.id)).toEqual([1, 2, 3]);
  });

  it('updates a member without sending the id in the body', async () => {
    const { svc, server } = await loaded();
    const done = svc.update({ ...nour, baseSalary: 13000 });
    const request = server.expectOne({ method: 'PUT', url: '/api/staff/1' });
    expect(request.request.body.id).toBeUndefined();
    request.flush({ message: 'Staff member saved', staff: { ...nour, baseSalary: 13000 } });
    expect(await done).toBeNull();
    expect(svc.staff()[0].baseSalary).toBe(13000);
  });

  it('removes a member from the list after the server deletes it', async () => {
    const { svc, server } = await loaded();
    const done = svc.remove(1);
    server.expectOne({ method: 'DELETE', url: '/api/staff/1' }).flush({ message: 'Staff member deleted' });
    expect(await done).toBeNull();
    expect(svc.staff().map((s) => s.id)).toEqual([2]);
  });

  it('keeps the list and returns the server message when validation fails', async () => {
    const { svc, server } = await loaded();
    const done = svc.add({ name: '', role: 'QA', baseSalary: 5000, allowances: 0, deductions: 0 });
    server
      .expectOne('/api/staff')
      .flush({ message: 'The name field is required.', errors: { name: ['The name field is required.'] } }, { status: 422, statusText: 'Unprocessable' });
    expect(await done).toBe('The name field is required.');
    expect(svc.staff().length).toBe(2);
  });

  it('asks the server for the report of the chosen month and saves it as a file', async () => {
    const { svc, server } = setup();
    const click = spyOn(HTMLAnchorElement.prototype, 'click');
    const done = svc.downloadReport('2026-11');
    server.expectOne('/api/payroll/report?month=2026-11').flush({ month: '2026-11', lines: [], totalNet: 0 });
    expect(await done).toBeNull();
    expect(click).toHaveBeenCalled();
  });
});
