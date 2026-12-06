import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom, map } from 'rxjs';
import { Category, Course } from '../../core/models';
import { AuthService, serverMessage } from '../../core/services/auth.service';
import { PerformanceService } from '../../core/services/performance.service';
import { generateThumbnail } from './thumbnail';

export type CourseSort = 'title' | 'priceAsc' | 'priceDesc';
export type CatalogCourse = Course & { instructorName: string };
export type NewCourse = Pick<Course, 'title' | 'category' | 'price' | 'description'> & {
  thumbnail?: string;
  instructorId?: number;
};
export type CourseChanges = Partial<Omit<NewCourse, 'instructorId'>>;

type ApiCourse = Omit<CatalogCourse, 'thumbnail' | 'instructorName'> & {
  thumbnail: string | null;
  instructorName: string | null;
};

interface CourseResponse {
  course: ApiCourse;
  message: string;
}

export interface EarningsReport {
  rate: number;
  sales: number;
  gross: number;
  earned: number;
  platform: number;
  rows: {
    id: number;
    invoiceId: number;
    courseTitle: string;
    date: string;
    price: number;
    share: number;
  }[];
}

@Injectable({ providedIn: 'root' })
export class CourseService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly performance = inject(PerformanceService);

  list(q = '', category: Category | '' = '', sort: CourseSort = 'title'): Observable<CatalogCourse[]> {
    const params = new HttpParams().set('q', q.trim()).set('category', category).set('sort', sort);
    return this.http.get<{ courses: ApiCourse[] }>('/api/courses', { params }).pipe(
      map(({ courses }) => courses.map((course) => this.display(course))),
    );
  }

  catalog(q: string, category: Category | '', sort: CourseSort): Observable<CatalogCourse[]> {
    return this.performance.measure('CatalogResponse', this.list(q, category, sort));
  }

  get(id: number): Observable<CatalogCourse> {
    return this.performance.measure('CourseDetailResponse', this.http.get<CourseResponse>(`/api/courses/${id}`))
      .pipe(map(({ course }) => this.display(course)));
  }

  instructors() {
    return this.http.get<{ instructors: { id: number; name: string }[] }>('/api/instructors')
      .pipe(map(({ instructors }) => instructors));
  }

  earnings() {
    return this.performance.measure('InstructorEarningsResponse', this.http.get<EarningsReport>('/api/instructor/earnings'));
  }

  canManage(course: Course): boolean {
    const user = this.auth.currentUser();
    return user?.role === 'admin' || (user?.role === 'instructor' && user.id === course.instructorId);
  }

  add(data: NewCourse): Promise<CourseResponse> {
    return firstValueFrom(this.http.post<CourseResponse>('/api/courses', data));
  }

  update(id: number, changes: CourseChanges): Promise<CourseResponse> {
    return firstValueFrom(this.http.patch<CourseResponse>(`/api/courses/${id}`, changes));
  }

  remove(id: number): Promise<{ message: string }> {
    return firstValueFrom(this.http.delete<{ message: string }>(`/api/courses/${id}`));
  }

  display(course: ApiCourse): CatalogCourse {
    return {
      ...course,
      instructorName: course.instructorName ?? 'Unknown instructor',
      thumbnail: course.thumbnail || generateThumbnail(course.category, course.title),
    };
  }
}

export function courseLoadError(error: unknown): string {
  return (error as { status?: number }).status === 404 ? 'Course not found' : serverMessage(error);
}
