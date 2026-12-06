import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { CATEGORIES } from '../../core/config';
import { Course } from '../../core/models';
import { AuthService, serverMessage } from '../../core/services/auth.service';
import { SoundService } from '../../core/services/sound.service';
import { readImage } from '../../core/utils';
import { SuccessCheck } from '../../shared/success-check/success-check';
import { CatalogCourse, CourseService } from '../courses/course.service';

@Component({
  selector: 'app-instructor-dashboard',
  imports: [ReactiveFormsModule, RouterLink, SuccessCheck],
  template: `
    <section class="container">
      <div class="top">
        <h1>{{ isAdmin() ? 'All courses' : 'My courses' }}</h1>
        <div>
          <a class="btn secondary" routerLink="/instructor/earnings">Earnings</a>
          <button class="btn" type="button" [disabled]="loading() || saving() || !!loadError()" (click)="startAdd()">Add course</button>
        </div>
      </div>

      @if (message()) {
        <p class="ok" role="status"><app-success-check /> {{ message() }}</p>
      }
      @if (!formOpen() && error()) { <p class="error" role="alert">{{ error() }}</p> }

      @if (formOpen()) {
        <form class="card" [formGroup]="form" (ngSubmit)="save()" novalidate>
          <h2>{{ editingId() ? 'Edit course' : 'New course' }}</h2>

          <label for="title">Title</label>
          <input id="title" formControlName="title" />
          @if (invalid('title')) { <p class="error">Title is required</p> }

          <label for="category">Category</label>
          <select id="category" formControlName="category">
            @for (c of categories; track c) { <option [value]="c">{{ c }}</option> }
          </select>

          <label for="price">Price (USD)</label>
          <input id="price" type="number" min="0" step="0.01" formControlName="price" />
          @if (invalid('price')) { <p class="error">Enter a price of 0 or more</p> }

          <label for="description">Description</label>
          <textarea id="description" rows="4" formControlName="description"></textarea>
          @if (invalid('description')) { <p class="error">Description is required</p> }

          @if (isAdmin() && !editingId()) {
            <label for="instructor">Instructor</label>
            <select id="instructor" formControlName="instructorId">
              <option [value]="0">Choose an instructor</option>
              @for (i of instructors(); track i.id) { <option [value]="i.id">{{ i.name }}</option> }
            </select>
            @if (invalid('instructorId')) { <p class="error">Choose an instructor</p> }
          }

          <label for="picture">Thumbnail (optional)</label>
          <input id="picture" type="file" accept="image/png,image/jpeg,image/gif,image/webp" (change)="onPicture($event)" />
          @if (pictureError()) { <p class="error">{{ pictureError() }}</p> }

          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          <div class="row">
            <button class="btn" type="submit" [disabled]="saving() || readingPicture() || !!pictureError()">{{ editingId() ? 'Save changes' : 'Add course' }}</button>
            <button class="btn secondary" type="button" [disabled]="saving() || readingPicture()" (click)="formOpen.set(false)">Cancel</button>
          </div>
        </form>
      }

      @if (loading()) {
        <p role="status">Loading courses…</p>
      } @else if (loadError()) {
        <p class="error" role="alert">{{ loadError() }}</p>
        <button class="btn secondary" type="button" (click)="load()">Try again</button>
      } @else if (mine().length) {
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Title</th><th>Category</th><th>Price</th>
                @if (isAdmin()) { <th>Instructor</th> }
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (c of mine(); track c.id) {
                <tr>
                  <td data-label="Title"><a [routerLink]="['/courses', c.id]">{{ c.title }}</a></td>
                  <td data-label="Category">{{ c.category }}</td>
                  <td data-label="Price">\${{ c.price.toFixed(2) }}</td>
                  @if (isAdmin()) { <td data-label="Instructor">{{ c.instructorName }}</td> }
                  <td class="actions" data-label="Actions">
                    <button class="btn secondary" type="button" [disabled]="saving() || formOpen()" (click)="startEdit(c)">Edit</button>
                    @if (confirmId() === c.id) {
                      <button class="btn danger" type="button" [disabled]="saving() || formOpen()" (click)="remove(c)">Confirm delete</button>
                      <button class="btn secondary" type="button" (click)="confirmId.set(null)">Keep</button>
                    } @else {
                      <button class="btn danger" type="button" [disabled]="saving() || formOpen()" (click)="confirmId.set(c.id)">Delete</button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <div class="card"><p>You have no courses yet. Choose "Add course" to publish your first one.</p></div>
      }
    </section>
  `,
  styles: `
    .top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.6rem; }
    .top .btn { margin-left: 0.4rem; }
    form.card { margin: 1rem 0; max-width: 40rem; }
    .row, .actions { display: flex; gap: 0.5rem; flex-wrap: wrap; margin-top: 0.8rem; }
    .actions { margin: 0; }
    .ok { display: flex; align-items: center; gap: 0.5rem; color: var(--success); }

    /* Phones: each table row becomes a card, so Edit and Delete never scroll out of view */
    @media (max-width: 600px) {
      thead { display: none; }
      table, tbody, tr, td { display: block; width: 100%; }
      tr { margin-bottom: 0.8rem; border: 1px solid var(--border); border-radius: 10px; padding: 0.3rem 0; background: #fff; }
      td { display: flex; justify-content: space-between; gap: 1rem; border-bottom: none; padding: 0.35rem 0.8rem; }
      td::before { content: attr(data-label); font-weight: 600; color: var(--muted); }
      td.actions { justify-content: flex-end; flex-wrap: wrap; }
      td.actions::before { display: none; }
    }
  `,
})
export class InstructorDashboard {
  private auth = inject(AuthService);
  private sound = inject(SoundService);
  courses = inject(CourseService);

  categories = CATEGORIES;
  instructors = signal<{ id: number; name: string }[]>([]);
  isAdmin = computed(() => this.auth.hasRole('admin'));
  private readonly all = signal<CatalogCourse[]>([]);
  mine = computed(() => {
    const me = this.auth.currentUser();
    const all = this.all();
    return this.isAdmin() ? all : all.filter((c) => c.instructorId === me?.id);
  });

  loading = signal(true);
  loadError = signal('');
  saving = signal(false);
  readingPicture = signal(false);
  formOpen = signal(false);
  editingId = signal<number | null>(null);
  confirmId = signal<number | null>(null);
  message = signal('');
  error = signal('');
  pictureError = signal('');
  private picture: string | undefined;

  form = inject(FormBuilder).nonNullable.group({
    title: ['', Validators.required],
    category: [CATEGORIES[0], Validators.required],
    price: [0, [Validators.required, Validators.min(0)]],
    description: ['', Validators.required],
    instructorId: [0],
  });

  constructor() {
    void this.load();
  }

  async load() {
    this.loading.set(true);
    this.loadError.set('');
    try {
      const [courses, instructors] = await Promise.all([
        firstValueFrom(this.courses.list()),
        this.isAdmin() ? firstValueFrom(this.courses.instructors()) : Promise.resolve([]),
      ]);
      this.all.set(courses);
      this.instructors.set(instructors);
    } catch (error) {
      this.loadError.set(serverMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  invalid(field: 'title' | 'price' | 'description' | 'instructorId') {
    const c = this.form.controls[field];
    return c.invalid && c.touched;
  }

  startAdd() {
    this.form.reset({ title: '', category: CATEGORIES[0], price: 0, description: '', instructorId: 0 });
    this.open(null);
  }

  startEdit(c: Course) {
    this.form.reset({ title: c.title, category: c.category, price: c.price, description: c.description, instructorId: c.instructorId });
    this.open(c.id);
  }

  private open(id: number | null) {
    this.editingId.set(id);
    this.picture = undefined;
    this.error.set('');
    this.pictureError.set('');
    this.message.set('');
    this.confirmId.set(null);
    this.formOpen.set(true);
  }

  async onPicture(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    this.picture = undefined;
    this.pictureError.set('');
    if (!file) return;
    this.readingPicture.set(true);
    try {
      this.picture = await readImage(file);
    } catch (message) {
      this.pictureError.set(String(message));
    } finally {
      this.readingPicture.set(false);
    }
  }

  async save() {
    if (this.saving() || this.readingPicture() || this.pictureError()) return;
    const v = this.form.getRawValue();
    const needsInstructor = this.isAdmin() && !this.editingId() && Number(v.instructorId) === 0;
    if (this.form.invalid || needsInstructor) {
      this.form.markAllAsTouched();
      if (needsInstructor) this.form.controls.instructorId.setErrors({ required: true });
      this.sound.play('error');
      return;
    }
    const id = this.editingId();
    const data = { title: v.title, category: v.category, price: Number(v.price), description: v.description };
    this.saving.set(true);
    this.error.set('');
    try {
      const result = id === null
        ? await this.courses.add({ ...data, thumbnail: this.picture, instructorId: this.isAdmin() ? Number(v.instructorId) : undefined })
        : await this.courses.update(id, { ...data, thumbnail: this.picture });
      const updated = this.courses.display(result.course);
      this.all.update((courses) => [...courses.filter((course) => course.id !== updated.id), updated]
        .sort((a, b) => a.title.localeCompare(b.title)));
      this.sound.play('success');
      this.message.set(result.message);
      this.formOpen.set(false);
    } catch (error) {
      this.error.set(serverMessage(error));
      this.sound.play('error');
    } finally {
      this.saving.set(false);
    }
  }

  async remove(c: Course) {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.message.set('');
    try {
      const response = await this.courses.remove(c.id);
      this.all.update((courses) => courses.filter((course) => course.id !== c.id));
      this.confirmId.set(null);
      this.sound.play('success');
      this.message.set(response.message);
    } catch (error) {
      this.error.set(serverMessage(error));
      this.sound.play('error');
    } finally {
      this.saving.set(false);
    }
  }
}
