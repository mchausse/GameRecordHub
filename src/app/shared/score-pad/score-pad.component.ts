import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { GameSlug } from '../../core/games/game-records.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { SavedPlayer } from '../../core/players/player.models';
import { ClearOnFocusDirective } from '../clear-on-focus.directive';
import { GameIconComponent } from '../game-icon.component';
import { gameName } from '../games';
import { SheetForfeits } from '../sheet-forfeits';
import { PlayerInitialComponent } from '../player-initial.component';

/**
 * The page every score sheet shares: heading, players, a table with one column per player,
 * the result and the save button. Each game projects its own rows as a <tbody>, and can add
 * elements marked setup, board, after, note or actions.
 */
@Component({
  selector: 'app-score-pad',
  imports: [ClearOnFocusDirective, FormsModule, GameIconComponent, PlayerInitialComponent, RouterLink, TranslatePipe],
  templateUrl: './score-pad.component.html',
  styleUrl: './score-pad.component.scss',
  // The rows come from each game's own template, so the table styles must reach them.
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class ScorePadComponent {
  readonly auth = inject(AuthService);
  readonly gameName = gameName;

  readonly slug = input.required<GameSlug>();
  readonly rulesUrl = input.required<string>();
  /** Players at the table only, in seating order. */
  readonly names = input.required<string[]>();
  readonly playerIds = input.required<Array<string | null>>();
  readonly savedPlayers = input<SavedPlayer[]>([]);
  /** Player counts to choose from. Leave empty for games with a fixed number of players. */
  readonly counts = input<readonly number[]>([]);
  /** One total per player, or null while that player's entries are invalid. */
  readonly totals = input.required<Array<number | null>>();
  /** Players to highlight when the highest total does not decide the game. */
  readonly highlighted = input<readonly number[] | null>(null);
  readonly result = input.required<string>();
  readonly error = input<string | null>(null);
  readonly message = input<string | null>(null);
  readonly ready = input(true);
  readonly saving = input(false);
  readonly canSave = input(true);
  /** Lets players give up. From then on, it decides the result and when the game can be saved. */
  readonly forfeits = input<SheetForfeits | null>(null);

  readonly countChange = output<number>();
  readonly nameChange = output<{ index: number; name: string }>();
  readonly playerChange = output<{ index: number; id: string }>();
  readonly save = output<void>();

  /** The highest total so far. Players who share it are all highlighted; the result names the winner. */
  readonly best = computed(() => {
    const totals = this.totals().filter((total): total is number => total !== null);
    return totals.length > 1 && totals.some((total) => total !== 0) ? Math.max(...totals) : null;
  });
  /** The forfeits of the game, once there are any. */
  get forfeited(): SheetForfeits | null {
    const forfeits = this.forfeits();
    return forfeits?.any ? forfeits : null;
  }

  isBest(index: number, total: number | null): boolean {
    if (this.forfeited) return this.forfeited.leaders.includes(index);
    return this.highlighted()?.includes(index) ?? (total !== null && total === this.best());
  }

  private readonly clearedNames = new Map<number, string>();

  seatedElsewhere(index: number, id: string): boolean {
    return this.playerIds().some((selected, seat) => seat !== index && selected === id);
  }

  rename(index: number, name: string): void {
    const previous = this.names()[index];
    if (!name && previous.trim() && !this.clearedNames.has(index)) this.clearedNames.set(index, previous);
    this.nameChange.emit({ index, name });
  }

  /** Focusing a name clears it, so leaving without typing brings the old name back. */
  keepName(index: number): void {
    const previous = this.clearedNames.get(index);
    this.clearedNames.delete(index);
    if (previous && !this.names()[index].trim()) this.nameChange.emit({ index, name: previous });
  }
}
