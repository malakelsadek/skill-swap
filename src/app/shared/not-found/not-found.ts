import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <section class="container center">
      <h1>Page not found</h1>
      <p>The page you asked for does not exist.</p>
      <a class="btn" routerLink="/">Back to home</a>
    </section>
  `,
  styles: `.center { text-align: center; margin-top: 3rem; }`,
})
export class NotFound {}
