import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { signIn } from '../../testing';
import { CourseService } from './course.service';

const input = { title: 'Test Course', category: 'Design' as const, price: 10, description: 'A test course' };
const course = { ...input, id: 1, instructorId: 5, instructorName: 'Dina Instructor', thumbnail: null };

describe('CourseService', () => {
  let courses: CourseService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    courses = TestBed.inject(CourseService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('passes trimmed search, category and sort to Laravel', async () => {
    const result = firstValueFrom(courses.catalog('  Test  ', 'Design', 'priceDesc'));
    const request = http.expectOne((req) => req.url === '/api/courses' && req.method === 'GET');
    expect(request.request.params.get('q')).toBe('Test');
    expect(request.request.params.get('category')).toBe('Design');
    expect(request.request.params.get('sort')).toBe('priceDesc');
    request.flush({ courses: [course] });

    const [item] = await result;
    expect(item.instructorName).toBe('Dina Instructor');
    expect(item.thumbnail).toContain('data:image/svg+xml');
  });

  it('fetches a course by ID and forwards a server 404', async () => {
    const result = firstValueFrom(courses.get(99));
    http.expectOne({ method: 'GET', url: '/api/courses/99' })
      .flush({ message: 'Course not found' }, { status: 404, statusText: 'Not Found' });
    await expectAsync(result).toBeRejectedWith(jasmine.objectContaining({ status: 404 }));
  });

  it('sends course changes to the API and returns server messages', async () => {
    const added = courses.add(input);
    const create = http.expectOne({ method: 'POST', url: '/api/courses' });
    expect(create.request.body).toEqual(input);
    create.flush({ course, message: 'Course added' });
    expect((await added).course.id).toBe(1);

    const updated = courses.update(1, { price: 12 });
    const update = http.expectOne({ method: 'PATCH', url: '/api/courses/1' });
    expect(update.request.body).toEqual({ price: 12 });
    update.flush({ course: { ...course, price: 12 }, message: 'Course updated' });
    expect((await updated).message).toBe('Course updated');

    const deleted = courses.remove(1);
    http.expectOne({ method: 'DELETE', url: '/api/courses/1' }).flush({ message: 'Course deleted' });
    expect((await deleted).message).toBe('Course deleted');
  });

  it('loads the server-calculated earnings report', async () => {
    const result = firstValueFrom(courses.earnings());
    const report = { rate: 0.7, sales: 1, gross: 10, earned: 7, platform: 3, rows: [] };
    http.expectOne({ method: 'GET', url: '/api/instructor/earnings' }).flush(report);
    expect(await result).toEqual(report);
  });

  it('shows management actions to owners and admins', () => {
    const item = courses.display(course);
    expect(courses.canManage(item)).toBeFalse();
    signIn('student1');
    expect(courses.canManage(item)).toBeFalse();
    signIn('instructor2');
    expect(courses.canManage(item)).toBeFalse();
    signIn('instructor1');
    expect(courses.canManage(item)).toBeTrue();
    signIn('admin');
    expect(courses.canManage(item)).toBeTrue();
  });
});
