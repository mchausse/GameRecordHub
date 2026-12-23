import { GameSlug } from '../core/games/game-records.service';

export interface GameInfo {
  name: string;
  players: string;
  icon: { tile: string; shape: string; accent: string; accentShape: string };
}

export const GAMES: Record<GameSlug, GameInfo> = {
  azul: {
    name: 'Azul', players: '2–4',
    icon: {
      tile: '#1F5FA8', shape: 'M8 8h15v15H8zM25 25h15v15H25z',
      accent: '#F0B83C', accentShape: 'M32.5 8l7.5 7.5-7.5 7.5-7.5-7.5zM15.5 25l7.5 7.5-7.5 7.5L8 32.5z',
    },
  },
  'castle-combo': {
    name: 'Castle Combo', players: '1–4',
    icon: {
      tile: '#754786', shape: 'M8 41V19h6v5h5v-5h10v5h5v-5h6v22H29v-7a5 5 0 0 0-10 0v7z',
      accent: '#F0B83C', accentShape: 'M23 5h12l-3.5 4 3.5 4H25.5v5H23z',
    },
  },
  'castles-of-burgundy': {
    name: 'The Castles of Burgundy', players: '2–4',
    icon: {
      tile: '#365D48', shape: 'M24 4l17 10v20L24 44 7 34V14z',
      accent: '#365D48', accentShape: 'M24 13l12 10h-4v11h-5v-7h-6v7h-5V23h-4z',
    },
  },
  'clank-catacombs': {
    name: 'Clank! Catacombs', players: '2–4',
    icon: {
      tile: '#8A2F2A', shape: 'M14 9h20l9 11-19 21L5 20z',
      accent: '#D9972B', accentShape: 'M17 20h14l-7 17zM19 11h10l2 7H17z',
    },
  },
  concordia: {
    name: 'Concordia', players: '2–5',
    icon: {
      tile: '#A85A2A', shape: 'M10 21h5v14h-5zM21.5 21h5v14h-5zM33 21h5v14h-5zM6 37h36v5H6z',
      accent: '#F0B83C', accentShape: 'M24 6l19 9v4H5v-4z',
    },
  },
  dominion: {
    name: 'Dominion', players: '2–4',
    icon: {
      tile: '#3F4A80', shape: 'M6 14l10 8 8-14 8 14 10-8-4 19H10z',
      accent: '#F0B83C', accentShape: 'M10 35h28v5H10z',
    },
  },
  harmonies: {
    name: 'Harmonies', players: '1–4',
    icon: {
      tile: '#2B7A58', shape: 'M24 5a9 9 0 0 1 8.5 6A9.5 9.5 0 0 1 31 30H17a9.5 9.5 0 0 1-1.5-19A9 9 0 0 1 24 5z',
      accent: '#F0B83C', accentShape: 'M21.5 30h5v8H35v4H13v-4h8.500z',
    },
  },
  'lost-cities': {
    name: 'Lost Cities', players: '2',
    icon: {
      tile: '#B65B32', shape: 'M18 19h9v7h7v7h7v8H4v-8h7v-7h7z',
      accent: '#F6C95A', accentShape: 'M36 7a5.500 5.500 0 1 1 0 11a5.500 5.500 0 1 1 0-11z',
    },
  },
  'sea-salt-paper': {
    name: 'Sea Salt & Paper', players: '2–4',
    icon: {
      tile: '#2B7384', shape: 'M5 28h38l-8 12H13zM25 7l12 18H25z',
      accent: '#F0B83C', accentShape: 'M22 12v13h-9z',
    },
  },
  wingspan: {
    name: 'Wingspan', players: '1–5',
    icon: {
      tile: '#5B3A6B', shape: 'M4 19l9-3c1-4 4-7 8-7 5 0 8 3 9 8l14 15-11-2c-3 5-8 7-14 6C12 35 9 29 11 22z',
      accent: '#F0B83C', accentShape: 'M18 21c6-1 11 1 14 7-7 3-13 0-14-7zM18 36h2.500v6H18zM24 36h2.500v6H24z',
    },
  },
  skyjo: {
    name: 'Skyjo', players: '2–8',
    icon: {
      tile: '#2C6E9B', shape: 'M7 9h15v14H7zM26 9h15v14H26zM7 27h15v14H7z',
      accent: '#F0B83C', accentShape: 'M26 27h15v14H26z',
    },
  },
  targi: {
    name: 'Targi', players: '2',
    icon: {
      tile: '#B5672B', shape: 'M4 40c6-12 12-17 18-17 4 0 7 3 10 3 4 0 8 5 12 14z',
      accent: '#F0B83C', accentShape: 'M33 6a7 7 0 1 1 0 14 7 7 0 1 1 0-14z',
    },
  },
  scattergories: {
    name: 'Scattergories', players: '2–6',
    icon: {
      tile: '#7A3E6D', shape: 'M9 5h30v38H9z',
      accent: '#7A3E6D', accentShape: 'M15 13h18v4H15zM15 22h18v4H15zM15 31h11v4H15z',
    },
  },
  'its-a-wonderful-world': {
    name: 'It’s a Wonderful World', players: '1–5',
    icon: {
      tile: '#23646B', shape: 'M24 5a19 19 0 1 1 0 38 19 19 0 1 1 0-38z',
      accent: '#D9972B', accentShape: 'M24 5c7 5 10 12 10 19s-3 14-10 19c-7-5-10-12-10-19S17 10 24 5zM5 22h38v4H5z',
    },
  },
  'hansa-teutonica': {
    name: 'Hansa Teutonica', players: '2–5',
    icon: {
      tile: '#7B4B2A', shape: 'M5 31h38l-6 10H11z',
      accent: '#F0B83C', accentShape: 'M22.500 5h3v24h-3zM10 10h28c-3 5-3 10 0 15H10c3-5 3-10 0-15z',
    },
  },
  zenith: {
    name: 'Zenith', players: '2',
    icon: {
      tile: '#33306B', shape: 'M24 12a12 12 0 1 1 0 24 12 12 0 1 1 0-24z',
      accent: '#F0B83C', accentShape: 'M4 32C14 32 34 24 44 14c-4 12-24 24-40 22z',
    },
  },
  'catan-duel': {
    name: 'Catan Duel', players: '2',
    icon: {
      tile: '#8C5A1E', shape: 'M4 41V25l9-8 9 8v16zM26 41V25l9-8 9 8v16z',
      accent: '#F0B83C', accentShape: 'M22 5h4v6h6v4h-6v6h-4v-6h-6v-4h6z',
    },
  },
  catan: {
    name: 'Catan', players: '3–6',
    icon: {
      tile: '#A63D2F', shape: 'M13 5h22l11 19-11 19H13L2 24z',
      accent: '#A63D2F', accentShape: 'M14 34V23l7-7 7 7h6v11z',
    },
  },
  mlem: {
    name: 'MLEM: Space Agency', players: '2–5',
    icon: {
      tile: '#3B4A8C', shape: 'M10 6l9 7h10l9-7v20a14 14 0 0 1-28 0z',
      accent: '#E2794F', accentShape: 'M21 30h6v6a3 3 0 0 1-6 0zM16 20h4v4h-4zM28 20h4v4h-4z',
    },
  },
  'dice-hospital': {
    name: 'Dice Hospital', players: '1–4',
    icon: {
      tile: '#2F7F79', shape: 'M12 6h24a6 6 0 0 1 6 6v24a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6V12a6 6 0 0 1 6-6z',
      accent: '#C8453B', accentShape: 'M20 13h8v7h7v8h-7v7h-8v-7h-7v-8h7z',
    },
  },
};

/** Every game, in alphabetical order of its name. */
export const GAME_SLUGS = (Object.keys(GAMES) as GameSlug[])
  .sort((a, b) => GAMES[a].name.localeCompare(GAMES[b].name, 'en'));

/** The end of a range such as 2–4, or the only number. */
export function maxPlayers(slug: GameSlug): number {
  return Number(GAMES[slug].players.split('–').at(-1));
}

export function isGameSlug(value: string | null): value is GameSlug {
  return value !== null && Object.hasOwn(GAMES, value);
}

/** Analytics can report games this version does not know, so those keep their raw name. */
export function gameName(slug: string): string {
  return isGameSlug(slug) ? GAMES[slug].name : slug;
}
