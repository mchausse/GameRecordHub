import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from './core/auth/auth.service';
import { AdminAccessService } from './core/analytics/admin-access.service';

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready;
  return auth.user() ? true : router.createUrlTree(['/login']);
};

export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready;
  return auth.user() ? router.createUrlTree(['/games']) : true;
};

export const adminGuard: CanActivateFn = async () => {
  const access = inject(AdminAccessService);
  const router = inject(Router);
  return await access.check() ? true : router.createUrlTree(['/games']);
};
