import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { SUBSCRIPTION_PRICE } from '../../core/config';
import { AuthService } from '../../core/services/auth.service';
import { SoundService } from '../../core/services/sound.service';
import { SuccessCheck } from '../../shared/success-check/success-check';
import { CartService } from '../student/cart.service';
import { PurchaseService } from '../student/purchase.service';
import { CatalogCourse, CourseService, courseLoadError } from './course.service';

@Component({
  selector: 'app-course-detail',
  imports: [RouterLink, SuccessCheck],
  template: `
    <section class="container">
      <a routerLink="/courses">&larr; All courses</a>

      @if (state().loading) {
        <p role="status">Loading course…</p>
      } @else if (state().course; as c) {
        <div class="detail">
          <img [src]="c.thumbnail" [alt]="c.title + ' thumbnail'" width="320" height="180" />
          <div class="info card">
            <span class="badge">{{ c.category }}</span>
            <h1>{{ c.title }}</h1>
            <p class="by">by {{ c.instructorName }}</p>
            <p>{{ c.description }}</p>
            <p class="price">\${{ c.price.toFixed(2) }}</p>

            @if (!auth.isLoggedIn()) {
              <p>
                <a class="btn" [routerLink]="['/login']" [queryParams]="{ returnUrl: '/courses/' + c.id }">Log in to buy this course</a>
              </p>
            } @else if (auth.hasRole('student')) {
              @if (owned()) {
                <p class="ok"><app-success-check /> You already own this course</p>
              } @else {
                <div class="actions">
                  <button class="btn" type="button" [disabled]="inCart() || adding()" (click)="addToCart()">
                    {{ inCart() ? 'In your cart' : 'Add to cart' }}
                  </button>
                  <button class="btn secondary" type="button" (click)="subscribe()">
                    Subscribe (\${{ plan }}/month)
                  </button>
                </div>
                @if (inCart()) { <p role="status"><a routerLink="/cart">Go to cart</a></p> }
              }
            } @else if (courses.canManage(c)) {
              <a class="btn" routerLink="/instructor">Manage this course</a>
            } @else {
              <p class="muted">Only student accounts can buy courses.</p>
            }
          </div>
        </div>
      } @else {
        <div class="card">
          <h1>Course unavailable</h1>
          <p role="alert">{{ state().error }}</p>
          <a class="btn" routerLink="/courses">Browse courses</a>
        </div>
      }
    </section>
  `,
  styles: `
    .detail { display: grid; gap: 1rem; margin-top: 0.8rem; grid-template-columns: 1fr; }
    @media (min-width: 768px) { .detail { grid-template-columns: 1fr 2fr; align-items: start; } }
    .detail img { width: 100%; border-radius: 10px; }
    .badge { display: inline-block; padding: 0.1rem 0.6rem; border-radius: 999px; background: #e8eef9; font-size: 0.8rem; }
    h1 { margin: 0.4rem 0; }
    .by, .muted { color: var(--muted); }
    .price { font-size: 1.6rem; font-weight: 700; color: var(--primary); margin: 0.5rem 0; }
    .actions { display: flex; gap: 0.6rem; flex-wrap: wrap; }
    .ok { display: flex; align-items: center; gap: 0.5rem; color: var(--success); }
  `,
})
export class CourseDetail {
  auth = inject(AuthService);
  courses = inject(CourseService);
  private sound = inject(SoundService);
  private router = inject(Router);

  plan = SUBSCRIPTION_PRICE.toFixed(2);
  private readonly loading = { course: null as CatalogCourse | null, loading: true, error: '' };
  readonly state = toSignal(inject(ActivatedRoute).paramMap.pipe(
    switchMap((params) => this.courses.get(Number(params.get('id'))).pipe(
      map((course) => ({ course, loading: false, error: '' })),
      catchError((error: unknown) => of({ course: null, loading: false, error: courseLoadError(error) })),
      startWith(this.loading),
    )),
  ), { initialValue: this.loading });

  private cartService = inject(CartService);
  private readonly purchases = inject(PurchaseService);
  private readonly ownedIds = toSignal(toObservable(this.auth.currentUser).pipe(
    switchMap((user) => user?.role === 'student' ? this.purchases.ownedCourseIds() : of({ data: [] as number[] })),
  ));
  inCart = computed(() => this.cartService.cart().some((c) => c.id === this.state().course?.id));
  owned = computed(() => this.ownedIds()?.data?.some((id) => id === this.state().course?.id) ?? false);
  adding = signal(false);

  async addToCart() {
    const course = this.state().course;
    if (!course || this.inCart() || this.adding()) return;
    this.adding.set(true);
    try {
      if (await this.cartService.add(course.id)) this.sound.play('cart');
    } finally {
      this.adding.set(false);
    }
  }

  /** The subscription is paid for at checkout (Member 3). */
  subscribe() {
    this.router.navigate(['/checkout'], { queryParams: { plan: 'subscription' } });
  }
}
