import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Earnings } from './earnings';

describe('Earnings', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('renders the amounts returned by Laravel', () => {
    const fixture = TestBed.createComponent(Earnings);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Loading earnings');

    http.expectOne('/api/instructor/earnings').flush({
      rate: 0.7, sales: 1, gross: 69.99, earned: 48.99, platform: 21,
      rows: [{ id: 1, invoiceId: 1, courseTitle: 'Angular', date: '2026-10-20T00:00:00Z', price: 69.99, share: 48.99 }],
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('$48.99');
    expect(fixture.nativeElement.textContent).toContain('Angular');
  });

  it('shows the server error without presenting it as zero sales', () => {
    const fixture = TestBed.createComponent(Earnings);
    http.expectOne('/api/instructor/earnings').flush(
      { message: 'Access denied' }, { status: 403, statusText: 'Forbidden' },
    );
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('Access denied');
    expect(fixture.nativeElement.textContent).not.toContain('No paid sales');
  });
});
