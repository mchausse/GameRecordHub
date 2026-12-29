import { Injectable } from '@angular/core';
import { getFunctions, httpsCallable } from 'firebase/functions';

import { unfinishedStore } from '../../core/drafts/unfinished-store';
import { gameStore } from '../../core/games/game-store';
import { auth, firebaseApp, firebaseAuthApi } from '../../core/firebase/firebase';

export const accountApi = { getFunctions, httpsCallable };

@Injectable({ providedIn: 'root' })
export class AccountService {
  /** Deletes the signed-in user's saved data and sign-in, then signs this browser out. */
  async delete(): Promise<void> {
    const uid = auth.currentUser?.uid;
    const functions = accountApi.getFunctions(firebaseApp, 'us-central1');
    // A long history takes longer than the default 70 seconds.
    await accountApi.httpsCallable<void, void>(functions, 'deleteAccount', { timeout: 300_000 })();
    gameStore.keepOnly(null);
    if (uid) unfinishedStore.forget(uid);
    try {
      await firebaseAuthApi.signOut(auth);
    } catch (error) {
      // The account is gone either way, so this must not look like a failed deletion.
      console.error('Unable to sign out after deleting the account.', error);
    }
  }
}
