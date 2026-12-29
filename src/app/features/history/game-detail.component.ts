import { Component, OnInit, effect, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { finalScoreSeats, isForfeited } from '../../core/games/forfeits';
import { gameOutcome, gameTotals } from '../../core/games/game-outcome';
import { GameRecordsService, SavedGame } from '../../core/games/game-records.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { GameIconComponent } from '../../shared/game-icon.component';
import { gameName } from '../../shared/games';
import { BurgundyFinalScore } from '../castles-of-burgundy/castles-of-burgundy.models';
import { GOODS, God, ConcordiaCategory } from '../concordia/concordia.models';
import { expeditionsForCount, scoreExpedition } from '../lost-cities/lost-cities.models';
import { DominionScore } from '../dominion/dominion.models';
import { ROUND_SHEETS, SavedRoundSheetGame, SheetRound, roundPoints } from '../round-sheets/round-sheets.models';
import { CHANGE_SUITS, REALM_CARDS, fromHandInputs, scoreHand } from '../fantasy-realms/fantasy-realms.models';
import { SCORE_SHEETS, ScoreSheetScore, ScoreSheetSlug } from '../score-sheets/score-sheets.models';

@Component({
  selector: 'app-game-detail',
  imports: [GameIconComponent, RouterLink, TranslatePipe],
  templateUrl: './game-detail.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './game-detail.component.scss',
})
export class GameDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly records = inject(GameRecordsService);
  private readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  readonly game = signal<SavedGame | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly ownerUid = signal<string | null>(null);
  readonly player = signal(0);
  readonly round = signal(0);
  readonly fromLeaderboard = this.route.snapshot.queryParamMap.get('from') === 'leaderboard';
  readonly gameName = gameName;
  readonly gameOutcome = gameOutcome;
  readonly gameTotals = gameTotals;
  readonly isForfeited = isForfeited;
  readonly finalScoreSeats = finalScoreSeats;
  readonly goods = GOODS;
  readonly gods: God[] = ['vesta', 'jupiter', 'saturnus', 'mercurius', 'mars'];
  readonly categories: ConcordiaCategory[] = [...this.gods, 'minerva'];
  readonly expeditionsForCount = expeditionsForCount;
  readonly scoreExpedition = scoreExpedition;
  readonly scoreSheets = SCORE_SHEETS;
  readonly roundPoints = roundPoints;
  readonly dominionFields: ReadonlyArray<{ key: keyof DominionScore; label: string }> = [
    { key: 'estates', label: 'Estates' }, { key: 'duchies', label: 'Duchies' },
    { key: 'provinces', label: 'Provinces' }, { key: 'curses', label: 'Curses' },
    { key: 'gardens', label: 'Gardens' }, { key: 'deckSize', label: 'Total cards in deck' },
    { key: 'adjustment', label: 'Expansion points adjustment' }, { key: 'turns', label: 'Turns played' },
  ];
  readonly cardRow = (index: number): number => Math.floor(index / 3) + 1;
  readonly finalFields: ReadonlyArray<{ key: keyof BurgundyFinalScore; label: string }> = [
    { key: 'unsoldGoods', label: 'Unsold goods tiles' },
    { key: 'silverlings', label: 'Remaining Silverlings' },
    { key: 'workers', label: 'Remaining workers' },
    { key: 'knowledge15SoldTypes', label: 'Tile 15: different sold goods types' },
    { key: 'knowledge16To23Buildings', label: 'Tiles 16–23: matching buildings' },
    { key: 'knowledge24AnimalTypes', label: 'Tile 24: different animal types' },
    { key: 'knowledge25SoldTiles', label: 'Tile 25: sold goods tiles' },
    { key: 'knowledge26Bonuses', label: 'Tile 26: colour bonus tiles' },
  ];

  /** Who took a Tarot or Belote deal and how it went. */
  dealSummary({ gameSlug, playerNames }: SavedRoundSheetGame, { deal = [] }: SheetRound): string {
    return ROUND_SHEETS[gameSlug].deal!.fields.flatMap(({ label, options, nobody, visible }, index) => {
      const value = deal[index];
      if (!(visible?.(deal, playerNames.length) ?? true) || ((nobody || options) && !value && label !== 'Contract')) return [];
      return [`${this.i18n.translate(label)}: ${nobody ? playerNames[value - 1] : options ? this.i18n.translate(options[value]) : value}`];
    }).join(' · ');
  }

  /** The choices behind a calculated score, such as the board side. */
  calculatorChoices(slug: ScoreSheetSlug, { inputs }: ScoreSheetScore): Array<{ label: string; option: string }> {
    return inputs ? SCORE_SHEETS[slug].calculator!.choices.flatMap(({ label, options, visible }, index) =>
      visible?.(inputs) ?? true ? [{ label, option: options[inputs[index]] }] : []) : [];
  }

  /** What the points of a field were calculated from, without the empty rows. */
  calculatorRows(slug: ScoreSheetSlug, { inputs }: ScoreSheetScore, field: number) {
    const calculator = SCORE_SHEETS[slug].calculator;
    const group = calculator?.fields.indexOf(field) ?? -1;
    return inputs && calculator && group >= 0
      ? (calculator.groups(inputs)[group] ?? []).map((row) => ({ ...row, value: inputs[row.index] })).filter(({ value }) => value > 0) : [];
  }

  /** The cards of a Fantasy Realms hand, with what each one copied, became and scored. */
  realmCards({ inputs = [] }: ScoreSheetScore) {
    const hand = fromHandInputs(inputs);
    const copies: Record<string, number> = { Shapeshifter: hand.shapeshifter, Mirage: hand.mirage, Doppelgänger: hand.doppelganger };
    return scoreHand(hand).map(({ id, blanked, strength, bonus, penalty }) => {
      const { name } = REALM_CARDS[id - 1];
      return {
        id, name, blanked, points: strength + bonus - penalty,
        copied: copies[name] ? REALM_CARDS[copies[name] - 1].name : null, suit: hand.bookCard === id ? CHANGE_SUITS[hand.bookSuit] : null,
      };
    });
  }

  constructor() {
    effect(() => {
      if (this.game() && (this.auth.user()?.uid ?? null) !== this.ownerUid()) {
        this.game.set(null);
        this.error.set(this.i18n.translate('Your account changed. Reload this page.'));
      }
    });
  }

  async ngOnInit(): Promise<void> {
    try {
      await this.auth.ready;
      this.ownerUid.set(this.auth.user()?.uid ?? null);
      const id = this.route.snapshot.paramMap.get('gameId');
      if (!id) throw new Error('Missing game ID.');
      const game = await this.records.game(id);
      const playerParam = this.route.snapshot.queryParamMap.get('player');
      if (playerParam !== null) {
        const index = Number(playerParam);
        if (/^(0|[1-9]\d*)$/.test(playerParam) && Number.isSafeInteger(index) && index < game.playerNames.length) {
          this.player.set(index);
        } else {
          console.warn('Invalid player index in saved game link.', playerParam);
        }
      }
      this.game.set(game);
    } catch (error) {
      console.error('Unable to load saved game', error);
      this.error.set(this.i18n.translate('Unable to load this saved game. Please try again.'));
    } finally {
      this.loading.set(false);
    }
  }
}
