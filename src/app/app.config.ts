import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { TitleStrategy, provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { apiInterceptor } from './core/api.interceptor';
import { AuthService } from './core/services/auth.service';
import { PerformanceService } from './core/services/performance.service';
import { SeedService } from './core/services/seed.service';
import { SkillSwapTitleStrategy } from './core/title.strategy';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    { provide: TitleStrategy, useClass: SkillSwapTitleStrategy },
    provideHttpClient(withInterceptors([apiInterceptor])),
    provideAppInitializer(() => {
      inject(PerformanceService).start();
      inject(SeedService).init(); // mock data for pages not yet on the API
      return inject(AuthService).init(); // guards wait for this
    }),
  ],
};
