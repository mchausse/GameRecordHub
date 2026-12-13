import { Injectable, effect, inject, signal } from '@angular/core';

import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';

export const adminAccessConfig = {
  enabled: () => !environment.qa,
};

@Injectable({ providedIn: 'root' })
export class AdminAccessService {
  private readonly auth = inject(AuthService);
  private readonly _isAdmin = signal(false);
  readonly isAdmin = this._isAdmin.asReadonly();
  private generation = 0;

  constructor() {
    effect(() => {
      const user = this.auth.user();
      const generation = ++this.generation;
      this._isAdmin.set(false);
      if (user && adminAccessConfig.enabled()) {
        void user.getIdTokenResult().then((token) => {
          if (generation === this.generation) this._isAdmin.set(token.claims['admin'] === true);
        }).catch((error: unknown) => console.error('Unable to check admin access.', error));
      }
    });
  }

  async check(): Promise<boolean> {
    if (!adminAccessConfig.enabled()) return false;
    await this.auth.ready;
    const user = this.auth.user();
    if (!user) return false;
    try {
      return (await user.getIdTokenResult()).claims['admin'] === true;
    } catch (error) {
      console.error('Unable to check admin access.', error);
      return false;
    }
  }
}
