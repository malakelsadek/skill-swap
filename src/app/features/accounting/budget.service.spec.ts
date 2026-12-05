import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BudgetEntry } from '../../core/models';
import { BudgetService, DepartmentSummary } from './budget.service';

const entry: BudgetEntry = { id: 1, department: 'Design', type: 'income', amount: 42000, date: '2026-10-05', note: 'Course sales' };
const summary: DepartmentSummary[] = [
  { department: 'Design', income: 42000, expenses: 0, marketing: 0, refunds: 0, net: 42000 },
  { department: 'Business', income: 0, expenses: 0, marketing: 0, refunds: 0, net: 0 },
  { department: 'Programming', income: 0, expenses: 0, marketing: 0, refunds: 0, net: 0 },
];
const tick = () => new Promise((resolve) => setTimeout(resolve));

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return { svc: TestBed.inject(BudgetService), server: TestBed.inject(HttpTestingController) };
}

describe('BudgetService', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('loads the entries and the summary the server calculated', async () => {
    const { svc, server } = setup();
    const done = svc.load();
    server.expectOne('/api/budget').flush({ entries: [entry], summary });
    expect(await done).toBeNull();
    expect(svc.entries().length).toBe(1);
    expect(svc.summary()[0].net).toBe(42000);
    expect(svc.loading()).toBeFalse();
  });

  it('adds an entry and then reloads, so the chart gets the new summary', async () => {
    const { svc, server } = setup();
    const done = svc.add({ department: 'Design', type: 'expense', amount: 500, date: '2026-11-01', note: 'Ads' });
    const post = server.expectOne({ method: 'POST', url: '/api/budget/entries' });
    expect(post.request.body.amount).toBe(500);
    post.flush({ message: 'Budget entry added' });
    await tick();
    server.expectOne('/api/budget').flush({ entries: [entry], summary });
    expect(await done).toBeNull();
  });

  it('returns the server message and does not reload when the entry is invalid', async () => {
    const { svc, server } = setup();
    const done = svc.add({ department: 'Design', type: 'income', amount: 0, date: '2026-11-01', note: 'x' });
    server.expectOne('/api/budget/entries').flush(
      { message: 'The amount field must be greater than 0.', errors: { amount: ['The amount field must be greater than 0.'] } },
      { status: 422, statusText: 'Unprocessable' },
    );
    expect(await done).toBe('The amount field must be greater than 0.');
  });

  it('deletes an entry and then reloads', async () => {
    const { svc, server } = setup();
    const done = svc.remove(1);
    server.expectOne({ method: 'DELETE', url: '/api/budget/entries/1' }).flush({ message: 'Budget entry deleted' });
    await tick();
    server.expectOne('/api/budget').flush({ entries: [], summary });
    expect(await done).toBeNull();
    expect(svc.entries().length).toBe(0);
  });
});
