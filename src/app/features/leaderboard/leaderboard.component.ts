import { Component, computed, DestroyRef, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, combineLatest, defer, EMPTY, from, switchMap, tap } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { GameRecordsService, LeaderboardEntry } from '../../core/games/game-records.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { GameIconComponent } from '../../shared/game-icon.component';
import { gameName, isGameSlug } from '../../shared/games';
import { ROUND_SHEETS, isRoundSheetSlug } from '../round-sheets/round-sheets.models';
import { PlayerInitialComponent } from '../../shared/player-initial.component';

@Component({
  selector: 'app-leaderboard',
  imports: [GameIconComponent, PlayerInitialComponent, RouterLink, TranslatePipe],
  templateUrl: './leaderboard.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './leaderboard.component.scss',
})
export class LeaderboardComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly records = inject(GameRecordsService);
  private readonly destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  readonly gameName = signal<string | null>(null);
  readonly slug = signal('');
  readonly lowestFirst = (slug: string): boolean => isRoundSheetSlug(slug) && ROUND_SHEETS[slug].lowestWins;
  readonly loading = signal(true);
  readonly error = signal(false);
  private readonly ownerUid = signal<string | null>(null);
  private readonly entries = signal<LeaderboardEntry[]>([]);
  readonly rankedEntries = computed(() => {
    if (this.auth.user()?.uid !== this.ownerUid()) return [];
    let rank = 0;
    return this.entries().map((entry, index, entries) => {
      if (index === 0 || entry.score !== entries[index - 1].score) rank++;
      return { ...entry, rank };
    });
  });

  constructor() {
    combineLatest([this.route.paramMap, toObservable(this.auth.user)]).pipe(
      switchMap(([params, user]) => {
        const slug = params.get('gameSlug');
        this.entries.set([]);
        this.ownerUid.set(null);
        this.error.set(false);
        this.slug.set(slug ?? '');
        this.gameName.set(isGameSlug(slug) ? gameName(slug) : null);
        if (!user || !isGameSlug(slug)) {
          this.loading.set(false);
          return EMPTY;
        }
        this.loading.set(true);
        return defer(() => from(this.records.leaderboard(slug))).pipe(
          tap((entries) => {
            this.entries.set(entries);
            this.ownerUid.set(user.uid);
            this.loading.set(false);
          }),
          catchError((error: unknown) => {
            console.error('Unable to load leaderboard.', error);
            this.error.set(true);
            this.loading.set(false);
            return EMPTY;
          }),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe();
  }
}
