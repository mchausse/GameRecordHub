/** One thing players enter about a deal. Every value is a number, so that a deal is saved as a flat list. */
export interface DealField {
  label: string;
  hint?: string;
  /** The value is an index into these options. */
  options?: readonly string[];
  /** The value is a seat numbered from 1, and 0 means this label. */
  nobody?: string;
  /** The value is a number up to this one. */
  max?: number;
  visible?: (deal: readonly number[], count: number) => boolean;
}

export interface DealRules {
  fields: readonly DealField[];
  valid: (deal: readonly number[], count: number) => boolean;
  points: (deal: readonly number[], count: number) => number[];
}

const CHOOSE_PLAYER = 'Choose a player';

/** The highest value of a field for this many players. */
function highest({ options, nobody, max = 0 }: DealField, count: number): number {
  return options ? options.length - 1 : nobody ? count : max;
}

/** Hidden fields must stay at 0, and the first one says who took the deal. */
function validFields(fields: readonly DealField[], deal: readonly number[], count: number): boolean {
  return deal.length === fields.length && deal[0] > 0 && deal.every((value, index) => Number.isInteger(value) && value >= 0
    && value <= (fields[index].visible?.(deal, count) ?? true ? highest(fields[index], count) : 0));
}

/** Tarot: the points the taker needs with 0 to 3 bouts. */
const TAROT_TARGETS = [56, 51, 41, 36];
const TAROT_MULTIPLIERS = [1, 2, 4, 6];
const POIGNEES = [0, 20, 30, 40];
const SLAMS = [0, 200, 400, -200];

const TAROT_FIELDS: readonly DealField[] = [
  { label: 'Taker', nobody: CHOOSE_PLAYER },
  { label: 'Partner', nobody: 'Taker plays alone', visible: (_, count) => count === 5 },
  { label: 'Contract', options: ['Petite', 'Garde', 'Garde sans le chien', 'Garde contre le chien'] },
  { label: 'Taker’s bouts', max: 3 },
  { label: 'Taker’s card points', max: 91 },
  { label: 'Petit au bout', options: ['Nobody', 'Taker’s side', 'Defenders'] },
  { label: 'Poignée', options: ['None', 'Single (20)', 'Double (30)', 'Triple (40)'] },
  { label: 'Slam', options: ['None', 'Made without announcing (+200)', 'Announced and made (+400)', 'Announced and failed (−200)'] },
];

export const TAROT: DealRules = {
  fields: TAROT_FIELDS,
  valid: (deal, count) => validFields(TAROT_FIELDS, deal, count) && deal[0] !== deal[1],
  points: ([taker, partner, contract, bouts, cards, petit, poignee, slam], count) => {
    const difference = cards - TAROT_TARGETS[bouts];
    const side = difference >= 0 ? 1 : -1;
    // What each defender pays the taker, or receives when it is negative.
    const stake = (side * (25 + Math.abs(difference)) + [0, 10, -10][petit]) * TAROT_MULTIPLIERS[contract]
      + side * POIGNEES[poignee] + SLAMS[slam];
    const defenders = count - (partner ? 2 : 1);
    return Array.from({ length: count }, (_, player) => player + 1 === taker ? stake * (partner ? defenders - 1 : defenders)
      : player + 1 === partner ? stake : 0 - stake);
  },
};

const BELOTE_FIELDS: readonly DealField[] = [
  { label: 'Taker', nobody: CHOOSE_PLAYER },
  { label: 'Won every trick', nobody: 'Nobody' },
  { label: 'Taker’s card points', max: 162, visible: ([, capot]) => capot === 0 },
  { label: 'Belote and rebelote', nobody: 'Nobody' },
];

export const BELOTE: DealRules = {
  fields: BELOTE_FIELDS,
  valid: (deal, count) => validFields(BELOTE_FIELDS, deal, count),
  points: ([taker, capot, cards, belote]) => {
    const bonus = (team: number) => belote === team ? 20 : 0;
    const defender = 3 - taker;
    const made = cards + bonus(taker) > 162 - cards + bonus(defender);
    return [1, 2].map((team) => bonus(team) + (capot ? (capot === team ? 250 : 0)
      : !made ? (team === defender ? 162 : 0) : team === taker ? cards : 162 - cards));
  },
};
