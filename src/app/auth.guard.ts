import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from './core/auth/auth.service';
import { SignInDraftService } from './core/drafts/sign-in-draft.service';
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
  const drafts = inject(SignInDraftService);
  await auth.ready;
  if (auth.user()) return router.createUrlTree(['/games']);
  // The score sheet being left is still open here, so its scores can be kept.
  drafts.save();
  return true;
};

export const adminGuard: CanActivateFn = async () => {
  const access = inject(AdminAccessService);
  const router = inject(Router);
  return await access.check() ? true : router.createUrlTree(['/games']);
};
