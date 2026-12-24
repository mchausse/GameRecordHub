import type { SheetCalculator } from '../score-sheets/sheet-calculators';

export type Suit = 'Land' | 'Flood' | 'Weather' | 'Flame' | 'Army' | 'Wizard' | 'Leader' | 'Beast' | 'Weapon' | 'Artifact' | 'Wild';
export const SUITS: readonly Suit[] = ['Land', 'Flood', 'Weather', 'Flame', 'Army', 'Wizard', 'Leader', 'Beast', 'Weapon', 'Artifact', 'Wild'];
/** The suits Book of Changes can give, in the order they are saved. */
export const CHANGE_SUITS = SUITS.slice(0, 10);

/** Every card of the base game. Saved hands use its position from 1, so the order must not change. */
const DECK = [
  ['Mountain', 'Land', 9], ['Cavern', 'Land', 6], ['Bell Tower', 'Land', 8], ['Forest', 'Land', 7], ['Earth Elemental', 'Land', 4],
  ['Fountain of Life', 'Flood', 1], ['Swamp', 'Flood', 18], ['Great Flood', 'Flood', 32], ['Island', 'Flood', 14], ['Water Elemental', 'Flood', 4],
  ['Rainstorm', 'Weather', 8], ['Blizzard', 'Weather', 30], ['Smoke', 'Weather', 27], ['Whirlwind', 'Weather', 13], ['Air Elemental', 'Weather', 4],
  ['Wildfire', 'Flame', 40], ['Candle', 'Flame', 2], ['Forge', 'Flame', 9], ['Lightning', 'Flame', 11], ['Fire Elemental', 'Flame', 4],
  ['Knights', 'Army', 20], ['Elven Archers', 'Army', 10], ['Light Cavalry', 'Army', 17], ['Dwarvish Infantry', 'Army', 15], ['Rangers', 'Army', 5],
  ['Collector', 'Wizard', 7], ['Beastmaster', 'Wizard', 9], ['Necromancer', 'Wizard', 3], ['Warlock Lord', 'Wizard', 25], ['Enchantress', 'Wizard', 5],
  ['King', 'Leader', 8], ['Queen', 'Leader', 6], ['Princess', 'Leader', 2], ['Warlord', 'Leader', 4], ['Empress', 'Leader', 15],
  ['Unicorn', 'Beast', 9], ['Basilisk', 'Beast', 35], ['Warhorse', 'Beast', 6], ['Dragon', 'Beast', 30], ['Hydra', 'Beast', 12],
  ['Warship', 'Weapon', 23], ['Magic Wand', 'Weapon', 1], ['Sword of Keth', 'Weapon', 7], ['Elven Longbow', 'Weapon', 3], ['War Dirigible', 'Weapon', 35],
  ['Shield of Keth', 'Artifact', 4], ['Gem of Order', 'Artifact', 5], ['World Tree', 'Artifact', 2], ['Book of Changes', 'Artifact', 3], ['Protection Rune', 'Artifact', 1],
  ['Shapeshifter', 'Wild', 0], ['Mirage', 'Wild', 0], ['Doppelgänger', 'Wild', 0],
] as const;

export type RealmName = typeof DECK[number][0];
export interface RealmCard { id: number; name: RealmName; suit: Suit; strength: number }

export const REALM_CARDS: readonly RealmCard[] = DECK.map(([name, suit, strength], index) => ({ id: index + 1, name, suit, strength }));
const BY_NAME = new Map(REALM_CARDS.map((card) => [card.name, card]));
export const realmId = (name: RealmName): number => BY_NAME.get(name)!.id;

export const HAND_SIZE = 7;
/** Necromancer adds a card from the discard area. */
export const MAX_HAND = 8;

/** What a player holds and how they use the cards that change others. Card ids are 0 when there is none. */
export interface RealmHand {
  cards: number[];
  shapeshifter: number;
  mirage: number;
  doppelganger: number;
  /** The card Book of Changes changes, and the position of its new suit in CHANGE_SUITS. */
  bookCard: number;
  bookSuit: number;
}

export const emptyHand = (): RealmHand => ({ cards: [], shapeshifter: 0, mirage: 0, doppelganger: 0, bookCard: 0, bookSuit: 0 });

export function toHandInputs({ cards, shapeshifter, mirage, doppelganger, bookCard, bookSuit }: RealmHand): number[] {
  return [...cards, ...Array(MAX_HAND - cards.length).fill(0), shapeshifter, mirage, doppelganger, bookCard, bookSuit];
}

export function fromHandInputs(inputs: readonly number[]): RealmHand {
  const [shapeshifter, mirage, doppelganger, bookCard, bookSuit] = inputs.slice(MAX_HAND);
  return { cards: inputs.slice(0, MAX_HAND).filter(Boolean), shapeshifter, mirage, doppelganger, bookCard, bookSuit };
}

const SHAPESHIFTER_SUITS: readonly Suit[] = ['Artifact', 'Leader', 'Wizard', 'Weapon', 'Beast'];
const MIRAGE_SUITS: readonly Suit[] = ['Army', 'Land', 'Weather', 'Flood', 'Flame'];
const NECROMANCER_SUITS: readonly Suit[] = ['Army', 'Leader', 'Wizard', 'Beast'];
export const SHAPESHIFTER_CARDS = REALM_CARDS.filter(({ suit }) => SHAPESHIFTER_SUITS.includes(suit));
export const MIRAGE_CARDS = REALM_CARDS.filter(({ suit }) => MIRAGE_SUITS.includes(suit));

/** Which cards the wild cards and Book of Changes of a hand can point to. */
export function realmTargets(hand: RealmHand, holder: RealmName): number[] {
  if (!hand.cards.includes(realmId(holder))) return [];
  if (holder === 'Shapeshifter') return SHAPESHIFTER_CARDS.map(({ id }) => id);
  if (holder === 'Mirage') return MIRAGE_CARDS.map(({ id }) => id);
  return hand.cards.filter((id) => id !== realmId(holder));
}

/** Forgets choices that no longer match the cards of the hand. */
export function tidyHand(hand: RealmHand): RealmHand {
  const keep = (id: number, holder: RealmName) => realmTargets(hand, holder).includes(id) ? id : 0;
  const bookCard = keep(hand.bookCard, 'Book of Changes');
  return {
    cards: hand.cards, shapeshifter: keep(hand.shapeshifter, 'Shapeshifter'), mirage: keep(hand.mirage, 'Mirage'),
    doppelganger: keep(hand.doppelganger, 'Doppelgänger'), bookCard, bookSuit: bookCard ? hand.bookSuit : 0,
  };
}

export type HandIssue = 'Choose 7 cards for each player.' | 'Necromancer adds an Army, Leader, Wizard or Beast as an 8th card.';

export function handIssue({ cards }: RealmHand): HandIssue | null {
  const necromancer = realmId('Necromancer');
  if (cards.length === MAX_HAND) {
    return cards.includes(necromancer) && cards.some((id) => id !== necromancer && NECROMANCER_SUITS.includes(REALM_CARDS[id - 1].suit))
      ? null : 'Necromancer adds an Army, Leader, Wizard or Beast as an 8th card.';
  }
  return cards.length === HAND_SIZE ? null : 'Choose 7 cards for each player.';
}

/** A card as it counts in the hand, after the wild cards and Book of Changes. */
interface PlayedCard {
  id: number;
  name: RealmName;
  suit: Suit;
  strength: number;
  bonus: boolean;
  penalty: boolean;
}

export interface CardScore {
  id: number;
  blanked: boolean;
  strength: number;
  bonus: number;
  /** Zero or more, to subtract. */
  penalty: number;
}

type Matcher = (card: PlayedCard) => boolean;
const isSuit = (...suits: Suit[]): Matcher => ({ suit }) => suits.includes(suit);
const isName = (...names: RealmName[]): Matcher => ({ name }) => names.includes(name);
const notLightning = (card: PlayedCard) => card.suit === 'Flame' && card.name !== 'Lightning';

/** The other cards that each card blanks. `army` tells whether its penalty still reads Army. */
const BLANKS: Partial<Record<RealmName, (card: PlayedCard, army: Matcher) => boolean>> = {
  'Great Flood': (card, army) => army(card) || (card.suit === 'Land' && card.name !== 'Mountain') || notLightning(card),
  Rainstorm: notLightning,
  Blizzard: isSuit('Flood'),
  Wildfire: (card) => !isSuit('Flame', 'Wizard', 'Weather', 'Weapon', 'Artifact')(card)
    && !isName('Mountain', 'Great Flood', 'Island', 'Unicorn', 'Dragon')(card),
  Basilisk: (card, army) => army(card) || isSuit('Leader', 'Beast')(card),
};

/** Cards that are blanked without, or with, some other card. */
const NEEDS: Partial<Record<RealmName, Suit>> = { Smoke: 'Flame', Warship: 'Flood', 'War Dirigible': 'Army' };
const AVOIDS: Partial<Record<RealmName, Suit>> = { 'War Dirigible': 'Weather' };

/** Cards whose bonus clears whole penalties. Island clears only one, which is tried on each card. */
const CLEARS: Partial<Record<RealmName, Matcher>> = {
  Mountain: isSuit('Flood'), Cavern: isSuit('Weather'), Beastmaster: isSuit('Beast'), 'Protection Rune': () => true,
};

function collectorBonus(cards: PlayedCard[]): number {
  return Math.max(0, ...SUITS.map((suit) => {
    const names = new Set(cards.filter((card) => card.suit === suit).map(({ name }) => name)).size;
    return names >= 5 ? 100 : names === 4 ? 40 : names === 3 ? 10 : 0;
  }));
}

function gemBonus(cards: PlayedCard[]): number {
  const strengths = new Set(cards.map(({ strength }) => strength));
  let longest = 0;
  for (const start of strengths) {
    if (strengths.has(start - 1)) continue;
    let length = 1;
    while (strengths.has(start + length)) length++;
    longest = Math.max(longest, length);
  }
  return [0, 0, 0, 10, 30, 60, 100, 150][Math.min(longest, 7)];
}

/** The bonus of a card with the others that are still active. */
function cardBonus(card: PlayedCard, others: PlayedCard[]): number {
  const count = (...suits: Suit[]) => others.filter(isSuit(...suits)).length;
  const has = (...names: RealmName[]) => others.some(isName(...names));
  const strengths = (cards: PlayedCard[]) => cards.map(({ strength }) => strength);
  switch (card.name) {
    case 'Mountain': return has('Smoke') && has('Wildfire') ? 50 : 0;
    case 'Cavern': return has('Dwarvish Infantry', 'Dragon') ? 25 : 0;
    case 'Bell Tower': return count('Wizard') ? 15 : 0;
    case 'Forest': return 12 * (count('Beast') + others.filter((other) => other.name === 'Elven Archers' && other.suit !== 'Beast').length);
    case 'Earth Elemental': return 15 * count('Land');
    case 'Fountain of Life': return Math.max(0, ...strengths(others.filter(isSuit('Weapon', 'Flood', 'Flame', 'Land', 'Weather'))));
    case 'Water Elemental': return 15 * count('Flood');
    case 'Rainstorm': return 10 * count('Flood');
    case 'Whirlwind': return has('Rainstorm') && has('Blizzard', 'Great Flood') ? 40 : 0;
    case 'Air Elemental': return 15 * count('Weather');
    case 'Candle': return has('Book of Changes') && has('Bell Tower') && count('Wizard') ? 100 : 0;
    case 'Forge': return 9 * count('Weapon', 'Artifact');
    case 'Lightning': return has('Rainstorm') ? 30 : 0;
    case 'Fire Elemental': return 15 * count('Flame');
    case 'Elven Archers': return count('Weather') ? 0 : 5;
    case 'Rangers': return 10 * count('Land');
    case 'Collector': return collectorBonus([card, ...others]);
    case 'Beastmaster': return 9 * count('Beast');
    case 'Enchantress': return 5 * count('Land', 'Weather', 'Flood', 'Flame');
    case 'King': return (has('Queen') ? 20 : 5) * count('Army');
    case 'Queen': return (has('King') ? 20 : 5) * count('Army');
    case 'Princess': return 8 * count('Army', 'Wizard', 'Leader');
    case 'Warlord': return strengths(others.filter(isSuit('Army'))).reduce((sum, value) => sum + value, 0);
    case 'Empress': return 10 * count('Army');
    case 'Unicorn': return has('Princess') ? 30 : has('Empress', 'Queen', 'Enchantress') ? 15 : 0;
    case 'Warhorse': return count('Leader', 'Wizard') ? 14 : 0;
    case 'Hydra': return has('Swamp') ? 28 : 0;
    case 'Magic Wand': return count('Wizard') ? 25 : 0;
    case 'Sword of Keth': return !count('Leader') ? 0 : has('Shield of Keth') ? 40 : 10;
    case 'Elven Longbow': return has('Elven Archers', 'Warlord', 'Beastmaster') ? 30 : 0;
    case 'Shield of Keth': return !count('Leader') ? 0 : has('Sword of Keth') ? 40 : 15;
    case 'Gem of Order': return gemBonus([card, ...others]);
    case 'World Tree': return new Set([card, ...others].map(({ suit }) => suit)).size === others.length + 1 ? 50 : 0;
    default: return 0;
  }
}

/** The points a card loses with the others that are still active. */
function cardPenalty(card: PlayedCard, others: PlayedCard[], army: Matcher): number {
  const count = (...suits: Suit[]) => others.filter(isSuit(...suits)).length;
  const armies = others.filter(army).length;
  switch (card.name) {
    case 'Swamp': return 3 * (armies + count('Flame'));
    case 'Blizzard': return 5 * (armies + count('Leader', 'Beast', 'Flame'));
    case 'Knights': return count('Leader') ? 0 : 8;
    case 'Light Cavalry': return 2 * count('Land');
    case 'Dwarvish Infantry': return 2 * armies;
    case 'Warlock Lord': return 10 * count('Leader', 'Wizard');
    case 'Empress': return 5 * count('Leader');
    case 'Dragon': return count('Wizard') ? 0 : 40;
    default: return 0;
  }
}

/** The cards of a hand, once the wild cards copy others and Book of Changes changes a suit. */
function playedCards(hand: RealmHand): PlayedCard[] {
  const cards = hand.cards.map((id): PlayedCard => ({ ...REALM_CARDS[id - 1], bonus: true, penalty: true }));
  const find = (id: number) => cards.find((card) => card.id === id);
  const copy = (holder: RealmName, target: Partial<PlayedCard> | undefined) => {
    const card = find(realmId(holder));
    if (card && target) Object.assign(card, target, { id: card.id });
  };
  const disguise = (id: number) => id ? { name: REALM_CARDS[id - 1].name, suit: REALM_CARDS[id - 1].suit, bonus: false, penalty: false } : undefined;
  const double = find(hand.doppelganger);
  copy('Doppelgänger', double && { ...double, bonus: false });
  copy('Shapeshifter', disguise(hand.shapeshifter));
  copy('Mirage', disguise(hand.mirage));
  const changed = find(hand.bookCard);
  if (changed && find(realmId('Book of Changes'))) changed.suit = CHANGE_SUITS[hand.bookSuit];
  return cards;
}

/**
 * Finds the blanked cards. A blanked card blanks nothing itself, so a card is only settled once
 * everything that could change it is. Cards that blank each other in a circle are all blanked.
 */
function activeCards(cards: PlayedCard[], armyFor: (card: PlayedCard) => Matcher): Set<PlayedCard> {
  const open = new Set(cards);
  const active = new Set<PlayedCard>();
  const blanking = (target: PlayedCard, card: PlayedCard) => card !== target
    && ((card.penalty && !!BLANKS[card.name]?.(target, armyFor(card)))
      || (target.penalty && AVOIDS[target.name] === card.suit));
  for (let settled = true; settled;) {
    settled = false;
    for (const card of open) {
      const others = (from: Set<PlayedCard>) => [...from].filter((other) => other !== card);
      const suit = card.penalty ? NEEDS[card.name] : undefined;
      const needed = (from: Set<PlayedCard>) => !suit || others(from).some(suit === 'Army' ? armyFor(card) : isSuit(suit));
      const blanked = [...active].some((other) => blanking(card, other)) || (!needed(active) && !needed(open));
      if (!blanked && (!needed(active) || [...open].some((other) => blanking(card, other)))) continue;
      open.delete(card);
      if (!blanked) active.add(card);
      settled = true;
    }
  }
  return active;
}

function scorePlayed(cards: PlayedCard[], islandTarget: PlayedCard | null): CardScore[] {
  const cleared = new Set(cards.filter((card) => card === islandTarget
    || cards.some((other) => other.bonus && CLEARS[other.name]?.(card))));
  const effective = cards.map((card) => ({ ...card, penalty: card.penalty && !cleared.has(card) }));
  const rangers = effective.some((card) => card.bonus && card.name === 'Rangers');
  const warship = effective.some((card) => card.bonus && card.name === 'Warship');
  const armyFor = (card: PlayedCard): Matcher => rangers || (warship && card.suit === 'Flood') ? () => false : isSuit('Army');
  const active = activeCards(effective, armyFor);
  return effective.map((card) => {
    if (!active.has(card)) return { id: card.id, blanked: true, strength: 0, bonus: 0, penalty: 0 };
    const others = [...active].filter((other) => other !== card);
    return {
      id: card.id, blanked: false, strength: card.strength,
      bonus: card.bonus ? cardBonus(card, others) : 0,
      penalty: card.penalty ? cardPenalty(card, others, armyFor(card)) : 0,
    };
  });
}

const cardTotal = (scores: CardScore[]) => scores.reduce((sum, { strength, bonus, penalty }) => sum + strength + bonus - penalty, 0);

/** Scores each card of a hand, clearing the penalty that suits the player best with Island. */
export function scoreHand(hand: RealmHand): CardScore[] {
  const cards = playedCards(hand);
  const island = cards.some((card) => card.bonus && card.name === 'Island');
  const targets = island ? cards.filter(isSuit('Flood', 'Flame')) : [];
  return targets.map((target) => scorePlayed(cards, target))
    .reduce((best, scores) => cardTotal(scores) > cardTotal(best) ? scores : best, scorePlayed(cards, null));
}

export const FANTASY_REALMS_CALCULATOR: SheetCalculator = {
  choices: [], fields: [0, 1, 2], size: MAX_HAND + 5,
  groups: () => [],
  points: (inputs) => inputs.map((entry) => {
    const scores = scoreHand(fromHandInputs(entry));
    return (['strength', 'bonus', 'penalty'] as const).map((key) => scores.reduce((sum, score) => sum + score[key], 0));
  }),
  valid: (inputs) => {
    const cards = inputs.flatMap((entry) => fromHandInputs(entry).cards);
    return new Set(cards).size === cards.length && inputs.every((entry) => entry.length === MAX_HAND + 5
      && entry.slice(0, MAX_HAND).every((id) => Number.isInteger(id) && id >= 0 && id <= REALM_CARDS.length)
      && handIssue(fromHandInputs(entry)) === null
      && Number.isInteger(entry[MAX_HAND + 4]) && entry[MAX_HAND + 4] >= 0 && entry[MAX_HAND + 4] < CHANGE_SUITS.length
      && toHandInputs(tidyHand(fromHandInputs(entry))).every((value, index) => value === entry[index]));
  },
};
