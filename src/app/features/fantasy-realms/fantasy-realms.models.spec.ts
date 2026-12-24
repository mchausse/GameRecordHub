import {
  FANTASY_REALMS_CALCULATOR, REALM_CARDS, RealmHand, RealmName, SHAPESHIFTER_CARDS, MIRAGE_CARDS, SUITS, CHANGE_SUITS, Suit,
  emptyHand, fromHandInputs, handIssue, realmId, realmTargets, scoreHand, tidyHand, toHandInputs,
} from './fantasy-realms.models';

describe('Fantasy Realms', () => {
  const hand = (names: RealmName[], change: Partial<RealmHand> = {}): RealmHand => ({ ...emptyHand(), cards: names.map(realmId), ...change });
  const total = (names: RealmName[], change: Partial<RealmHand> = {}) =>
    scoreHand(hand(names, change)).reduce((sum, { strength, bonus, penalty }) => sum + strength + bonus - penalty, 0);
  const card = (name: RealmName, names: RealmName[], change: Partial<RealmHand> = {}) =>
    scoreHand(hand([name, ...names], change))[0];
  const blanked = (name: RealmName, ...names: RealmName[]) => card(name, names).blanked;
  const book = (name: RealmName, suit: Suit) => ({ bookCard: realmId(name), bookSuit: CHANGE_SUITS.indexOf(suit) });

  it('has five cards in each suit and three wild cards', () => {
    expect(REALM_CARDS).toHaveSize(53);
    for (const suit of SUITS) expect(REALM_CARDS.filter((entry) => entry.suit === suit)).withContext(suit).toHaveSize(suit === 'Wild' ? 3 : 5);
    expect(SHAPESHIFTER_CARDS).toHaveSize(25);
    expect(MIRAGE_CARDS).toHaveSize(25);
  });

  it('scores each bonus with and without the cards it needs', () => {
    const cases: Array<[RealmName, RealmName[], number]> = [
      ['Mountain', ['Smoke', 'Wildfire'], 50], ['Mountain', ['Smoke'], 0], ['Cavern', ['Dragon'], 25], ['Bell Tower', ['Collector'], 15],
      ['Forest', ['Unicorn', 'Hydra', 'Elven Archers'], 36], ['Earth Elemental', ['Mountain', 'Forest'], 30], ['Fountain of Life', ['Warhorse', 'Forge', 'Mountain'], 9],
      ['Fountain of Life', ['King'], 0], ['Water Elemental', ['Swamp'], 15], ['Rainstorm', ['Swamp', 'Island'], 20], ['Whirlwind', ['Rainstorm', 'Great Flood'], 40],
      ['Whirlwind', ['Blizzard', 'Great Flood'], 0], ['Air Elemental', ['Rainstorm'], 15], ['Candle', ['Book of Changes', 'Bell Tower', 'Necromancer'], 100],
      ['Candle', ['Book of Changes', 'Bell Tower'], 0], ['Forge', ['Magic Wand', 'World Tree'], 18], ['Lightning', ['Rainstorm'], 30], ['Fire Elemental', ['Candle'], 15],
      ['Elven Archers', ['King'], 5], ['Elven Archers', ['Rainstorm'], 0], ['Rangers', ['Forest', 'Mountain'], 20], ['Beastmaster', ['Hydra', 'Unicorn'], 18],
      ['Enchantress', ['Forest', 'Rainstorm', 'Swamp', 'Lightning', 'King'], 20], ['King', ['Knights', 'Rangers'], 10], ['King', ['Knights', 'Queen'], 20],
      ['Queen', ['Knights', 'King'], 20], ['Princess', ['Knights', 'Collector', 'King', 'Forest'], 24], ['Warlord', ['Knights', 'Rangers'], 25],
      ['Empress', ['Knights'], 10], ['Unicorn', ['Princess', 'Queen'], 30], ['Unicorn', ['Enchantress'], 15], ['Unicorn', ['King'], 0], ['Warhorse', ['King', 'Queen'], 14],
      ['Hydra', ['Swamp'], 28], ['Magic Wand', ['Collector', 'Necromancer'], 25], ['Sword of Keth', ['King'], 10], ['Sword of Keth', ['King', 'Shield of Keth'], 40],
      ['Sword of Keth', ['Shield of Keth'], 0], ['Shield of Keth', ['King'], 15], ['Shield of Keth', ['King', 'Sword of Keth'], 40], ['Elven Longbow', ['Warlord'], 30],
      ['World Tree', ['Forest', 'King'], 50], ['World Tree', ['Forest', 'Mountain'], 0],
    ];
    for (const [name, names, bonus] of cases) expect(card(name, names).bonus).withContext(`${name} with ${names}`).toBe(bonus);
  });

  it('scores Collector sets and Gem of Order runs', () => {
    expect(card('Collector', ['King', 'Queen', 'Empress']).bonus).toBe(10);
    expect(card('Collector', ['King', 'Queen', 'Empress', 'Warlord']).bonus).toBe(40);
    expect(card('Collector', ['King', 'Queen', 'Empress', 'Warlord', 'Princess']).bonus).toBe(100);
    const run: RealmName[] = ['Warlord', 'Elven Longbow', 'Princess', 'Magic Wand', 'Warhorse', 'Sword of Keth'];
    expect([1, 2, 3, 4, 5, 6].map((count) => card('Gem of Order', run.slice(0, count)).bonus)).toEqual([0, 10, 30, 60, 100, 150]);
    expect(card('Gem of Order', ['Warlord', 'Earth Elemental', 'Warhorse']).bonus).toBe(10);
  });

  it('subtracts penalties', () => {
    const cases: Array<[RealmName, RealmName[], number]> = [
      ['Swamp', ['Knights', 'Candle', 'King'], 6], ['Blizzard', ['Knights', 'King', 'Hydra', 'Candle', 'Forest'], 20], ['Knights', [], 8], ['Knights', ['King'], 0],
      ['Light Cavalry', ['Forest', 'Mountain'], 4], ['Dwarvish Infantry', ['Knights', 'King'], 2], ['Warlock Lord', ['King', 'Collector'], 20],
      ['Empress', ['King', 'Queen'], 10], ['Dragon', ['King'], 40], ['Dragon', ['Collector'], 0],
    ];
    for (const [name, names, penalty] of cases) expect(card(name, names).penalty).withContext(`${name} with ${names}`).toBe(penalty);
  });

  it('blanks the right cards', () => {
    expect(['Knights', 'Forest', 'Candle'].every((name) => blanked(name as RealmName, 'Great Flood'))).toBeTrue();
    expect(['Mountain', 'Lightning', 'King'].some((name) => blanked(name as RealmName, 'Great Flood'))).toBeFalse();
    expect(blanked('Candle', 'Rainstorm')).toBeTrue();
    expect(blanked('Lightning', 'Rainstorm')).toBeFalse();
    expect(blanked('Swamp', 'Blizzard')).toBeTrue();
    expect(['Knights', 'King', 'Hydra', 'Swamp', 'Forest'].every((name) => blanked(name as RealmName, 'Wildfire'))).toBeTrue();
    expect(['Collector', 'Rainstorm', 'World Tree', 'Unicorn', 'Dragon', 'Island'].some((name) => blanked(name as RealmName, 'Wildfire'))).toBeFalse();
    expect(['Knights', 'King', 'Hydra'].every((name) => blanked(name as RealmName, 'Basilisk'))).toBeTrue();
    expect(blanked('Smoke')).toBeTrue();
    expect(blanked('Smoke', 'Candle')).toBeFalse();
    expect(blanked('Warship')).toBeTrue();
    expect(blanked('Warship', 'Swamp')).toBeFalse();
    expect(blanked('War Dirigible', 'Knights')).toBeFalse();
    expect(blanked('War Dirigible', 'Knights', 'Rainstorm')).toBeTrue();
    expect(blanked('War Dirigible')).toBeTrue();
  });

  it('lets blanked cards do nothing', () => {
    // Blizzard blanks Great Flood, which then leaves the armies alone.
    expect(blanked('Knights', 'Great Flood', 'Blizzard')).toBeFalse();
    // Rainstorm blanks the flame, so Smoke has none left and War Dirigible still sees Rainstorm.
    expect(blanked('Smoke', 'Candle', 'Rainstorm')).toBeTrue();
    // Smoke is blanked without a flame, so it does not ground War Dirigible.
    expect(blanked('War Dirigible', 'Knights', 'Smoke')).toBeFalse();
    expect(card('King', ['Knights', 'Great Flood']).bonus).toBe(0);
  });

  it('blanks cards that blank each other', () => {
    const change = book('Blizzard', 'Flame');
    const names: RealmName[] = ['Great Flood', 'Book of Changes'];
    expect(card('Blizzard', names, change).blanked).toBeTrue();
  });

  it('clears penalties', () => {
    expect(card('Swamp', ['Candle', 'Mountain']).penalty).toBe(0);
    expect(blanked('Swamp', 'Blizzard', 'Cavern')).toBeFalse();
    expect(blanked('King', 'Basilisk', 'Beastmaster')).toBeFalse();
    expect(card('Dragon', ['Protection Rune']).penalty).toBe(0);
    expect(card('Dwarvish Infantry', ['Knights', 'Rangers']).penalty).toBe(0);
    expect(blanked('Knights', 'Basilisk', 'Rangers')).toBeFalse();
    expect(blanked('King', 'Basilisk', 'Rangers')).toBeTrue();
    expect(card('Swamp', ['Knights', 'Candle', 'Warship']).penalty).toBe(3);
    expect(card('Blizzard', ['Knights', 'Warship']).penalty).toBe(5);
  });

  it('clears the penalty that helps most with Island', () => {
    expect(card('Swamp', ['Island', 'Candle', 'Forge']).penalty).toBe(0);
    expect(blanked('King', 'Island', 'Wildfire')).toBeFalse();
  });

  it('applies wild cards and Book of Changes', () => {
    expect(card('Knights', ['Shapeshifter'], { shapeshifter: realmId('King') }).penalty).toBe(0);
    expect(card('Shapeshifter', ['Knights'], { shapeshifter: realmId('King') })).toEqual(jasmine.objectContaining({ strength: 0, bonus: 0 }));
    expect(card('Hydra', ['Mirage'], { mirage: realmId('Swamp') }).bonus).toBe(28);
    expect(card('Doppelgänger', ['Dragon', 'King'], { doppelganger: realmId('Dragon') })).toEqual(jasmine.objectContaining({ strength: 30, penalty: 40, bonus: 0 }));
    expect(card('King', ['Book of Changes', 'Forest'], book('Forest', 'Army')).bonus).toBe(5);
    expect(total(['Shapeshifter', 'Mirage', 'Doppelgänger'])).toBe(0);
  });

  it('checks the size of a hand', () => {
    const seven: RealmName[] = ['Mountain', 'Cavern', 'Swamp', 'Island', 'Forge', 'King', 'Dragon'];
    expect(handIssue(hand(seven))).toBeNull();
    expect(handIssue(hand(seven.slice(1)))).toContain('7 cards');
    expect(handIssue(hand([...seven, 'Queen']))).toContain('Necromancer');
    expect(handIssue(hand([...seven, 'Necromancer']))).toBeNull();
    expect(handIssue(hand(['Mountain', 'Cavern', 'Swamp', 'Island', 'Forge', 'World Tree', 'Forest', 'Necromancer']))).toContain('Necromancer');
  });

  it('forgets choices for cards that left the hand', () => {
    const choices = { shapeshifter: realmId('King'), doppelganger: realmId('Swamp'), ...book('Forest', 'Army') };
    expect(tidyHand(hand(['Shapeshifter', 'Doppelgänger', 'Book of Changes', 'Swamp'], choices)))
      .toEqual(hand(['Shapeshifter', 'Doppelgänger', 'Book of Changes', 'Swamp'], { shapeshifter: realmId('King'), doppelganger: realmId('Swamp') }));
    expect(tidyHand(hand([], choices))).toEqual(hand([]));
    expect(realmTargets(hand(['Mirage']), 'Mirage')).toEqual(MIRAGE_CARDS.map(({ id }) => id));
  });

  it('saves hands and rejects impossible ones', () => {
    const { valid } = FANTASY_REALMS_CALCULATOR;
    const first = hand(['Mountain', 'Cavern', 'Swamp', 'Shapeshifter', 'Forge', 'King', 'Dragon'], { shapeshifter: realmId('Queen') });
    const second = hand(['Forest', 'Island', 'Candle', 'Hydra', 'Queen', 'Knights', 'Rangers']);
    expect(fromHandInputs(toHandInputs(first))).toEqual(first);
    expect(valid([first, second].map(toHandInputs))).toBeTrue();
    expect(valid([first, { ...second, cards: [...second.cards.slice(1), realmId('Mountain')] }].map(toHandInputs))).toBeFalse();
    expect(valid([toHandInputs({ ...first, shapeshifter: realmId('Swamp') })])).toBeFalse();
    expect(valid([toHandInputs({ ...first, bookSuit: 3 })])).toBeFalse();
    expect(valid([toHandInputs(first).slice(1)])).toBeFalse();
  });
});
