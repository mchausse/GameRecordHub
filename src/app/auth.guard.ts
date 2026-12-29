import { inject } from '@angular/core';
import { CanActivateFn, Route, Router } from '@angular/router';

import { AuthService } from './core/auth/auth.service';
import { GAME_PARAM } from './core/drafts/keep-sheet';
import { SignInDraftService } from './core/drafts/sign-in-draft.service';
import { UnfinishedGamesService } from './core/drafts/unfinished-games.service';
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

/** Opens a new sheet when the unfinished game in the address was completed, deleted, or belongs to someone else. */
export const unfinishedGameGuard: CanActivateFn = async (route, state) => {
  const id = route.queryParamMap.get(GAME_PARAM);
  // New sheets open without waiting for the account.
  if (!id) return true;
  const auth = inject(AuthService);
  const router = inject(Router);
  const unfinished = inject(UnfinishedGamesService);
  await auth.ready;
  const path = state.url.split('?')[0];
  return path === `/games/${unfinished.find(id)?.slug}` ? true : router.parseUrl(path);
};

/** Lets a score sheet continue an unfinished game. */
export const scoreSheet = (route: Route): Route => ({ ...route, canActivate: [unfinishedGameGuard] });

export const adminGuard: CanActivateFn = async () => {
  const access = inject(AdminAccessService);
  const router = inject(Router);
  return await access.check() ? true : router.createUrlTree(['/games']);
};
