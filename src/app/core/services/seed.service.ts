import { Injectable, inject } from '@angular/core';
import { KEYS } from '../config';
import { USERS_SEED } from '../seed/users.seed';
import { StorageService } from './storage.service';
import { ENROLLMENTS_SEED, INVOICES_SEED, PAYMENTS_SEED, REFUNDS_SEED } from '../../features/student/commerce.seed';

/** Fills localStorage with the remaining mock data. */
@Injectable({ providedIn: 'root' })
export class SeedService {
  private storage = inject(StorageService);

  init(): void {
    this.storage.seedIfEmpty(KEYS.users, USERS_SEED);
    // Member 3
    this.storage.seedIfEmpty(KEYS.invoices, INVOICES_SEED);
    this.storage.seedIfEmpty(KEYS.payments, PAYMENTS_SEED);
    this.storage.seedIfEmpty(KEYS.refunds, REFUNDS_SEED);
    this.storage.seedIfEmpty(KEYS.enrollments, ENROLLMENTS_SEED);
  }
}
