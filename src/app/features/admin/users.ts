import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { User } from '../../core/models';

@Component({
  selector: 'app-admin-users',
  template: `
    <section class="container">
      <h1>Users</h1>
      @if (loading()) { <p role="status">Loading users...</p> }
      @if (failed()) { <p class="error" role="alert">Could not load the users.</p> }
      <div class="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Username</th><th>Email</th><th>Role</th></tr></thead>
          <tbody>
            @for (u of users(); track u.id) {
              <tr><td>{{ u.name }}</td><td>{{ u.username }}</td><td>{{ u.email }}</td><td>{{ u.role }}</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
})
export class AdminUsers {
  users = signal<User[]>([]);
  loading = signal(true);
  failed = signal(false);

  constructor() {
    inject(HttpClient)
      .get<{ users: User[] }>('/api/users')
      .subscribe({
        next: (r) => {
          this.users.set(r.users);
          this.loading.set(false);
        },
        error: () => {
          this.failed.set(true);
          this.loading.set(false);
        },
      });
  }
}
