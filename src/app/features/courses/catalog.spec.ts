import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Catalog } from './catalog';

async function open(url: string) {
  document.cookie = 'sw_last_category=; Max-Age=0; path=/';
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([{ path: 'courses', component: Catalog }]),
    ],
  });
  const harness = await RouterTestingHarness.create();
  const page = await harness.navigateByUrl(url, Catalog);
  TestBed.tick();
  return { page, http: TestBed.inject(HttpTestingController) };
}

describe('Catalog category link from Home', () => {
  it('requests the linked category and displays the server results', async () => {
    const { page, http } = await open('/courses?category=Design');
    const request = http.expectOne((req) => req.url === '/api/courses' && req.params.get('category') === 'Design');
    request.flush({ courses: [{
      id: 1, title: 'Design Basics', category: 'Design', price: 10, description: 'Design',
      instructorId: 5, instructorName: 'Dina Instructor', thumbnail: null,
    }] });
    expect(page.category()).toBe('Design');
    expect(page.results().map((course) => course.title)).toEqual(['Design Basics']);
    http.verify();
  });

  it('ignores an unknown category', async () => {
    const { page, http } = await open('/courses?category=Cooking');
    http.expectOne((req) => req.url === '/api/courses' && req.params.get('category') === '').flush({ courses: [] });
    expect(page.category()).toBe('');
    http.verify();
  });

  it('cancels an earlier request when search changes', async () => {
    const { page, http } = await open('/courses');
    const initial = http.expectOne((req) => req.url === '/api/courses');
    page.query.set('angular');
    TestBed.tick();
    expect(initial.cancelled).toBeTrue();
    http.expectOne((req) => req.url === '/api/courses' && req.params.get('q') === 'angular').flush({ courses: [] });
    http.verify();
  });
});
