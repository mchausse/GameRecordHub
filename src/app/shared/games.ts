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
};

export const GAME_SLUGS = Object.keys(GAMES) as GameSlug[];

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
