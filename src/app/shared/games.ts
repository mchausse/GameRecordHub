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
  'ticket-to-ride': {
    name: 'Ticket to Ride', players: '2–5',
    icon: {
      tile: '#2F5D8A', shape: 'M8 14h20v-4h10v24H8zM10 37h6v5h-6zM30 37h6v5h-6z',
      accent: '#F0B83C', accentShape: 'M12 18h6v7h-6zM21 18h6v7h-6zM30 15h5v10h-5z',
    },
  },
  carcassonne: {
    name: 'Carcassonne', players: '2–5',
    icon: {
      tile: '#3E6B3A', shape: 'M24 5a6 6 0 0 1 5 9.500l13 6-4 7-7-2 6 17H27l-3-8-3 8H11l6-17-7 2-4-7 13-6A6 6 0 0 1 24 5z',
      accent: '#3E6B3A', accentShape: 'M22 9h4v4h-4z',
    },
  },
  'terraforming-mars': {
    name: 'Terraforming Mars', players: '1–5',
    icon: {
      tile: '#A8452E', shape: 'M24 4a20 20 0 1 1 0 40 20 20 0 1 1 0-40z',
      accent: '#4F8F4B', accentShape: 'M10 20c6-6 12-3 15 0s9 2 13-1c2 8-3 17-13 19-9 0-16-9-15-18z',
    },
  },
  'ark-nova': {
    name: 'Ark Nova', players: '1–4',
    icon: {
      tile: '#2A6F5E', shape: 'M24 22c7 0 13 7 13 13 0 5-5 7-13 7s-13-2-13-7c0-6 6-13 13-13z',
      accent: '#F0B83C', accentShape: 'M9 17a4 5 0 1 1 0 10 4 5 0 1 1 0-10zM18 7a4 5.500 0 1 1 0 11 4 5.500 0 1 1 0-11zM30 7a4 5.500 0 1 1 0 11 4 5.500 0 1 1 0-11zM39 17a4 5 0 1 1 0 10 4 5 0 1 1 0-10z',
    },
  },
  'dune-imperium-uprising': {
    name: 'Dune: Imperium – Uprising', players: '1–4',
    icon: {
      tile: '#B0642A', shape: 'M4 41c4-10 11-16 20-16 7 0 9 5 20 6v10z',
      accent: '#F0B83C', accentShape: 'M15 7a7 7 0 1 1 0 14 7 7 0 1 1 0-14zM33 11a4 4 0 1 1 0 8 4 4 0 1 1 0-8z',
    },
  },
  everdell: {
    name: 'Everdell', players: '1–4',
    icon: {
      tile: '#4B6B35', shape: 'M24 4l13 14h-6l9 11H8l9-11h-6z',
      accent: '#D9972B', accentShape: 'M20 29h8v14h-8z',
    },
  },
  '7-wonders': {
    name: '7 Wonders', players: '3–7',
    icon: {
      tile: '#8A6A22', shape: 'M24 6l19 34H5z',
      accent: '#F0D48A', accentShape: 'M24 6l19 34H28z',
    },
  },
  '7-wonders-duel': {
    name: '7 Wonders Duel', players: '2',
    icon: {
      tile: '#5A3F7A', shape: 'M15 10l12 30H3z',
      accent: '#F0B83C', accentShape: 'M33 10l12 30H21z',
    },
  },
  'flip-7': {
    name: 'Flip 7', players: '3–8',
    icon: {
      tile: '#1F7A7A', shape: 'M10 5h28v38H10z',
      accent: '#F0B83C', accentShape: 'M16 12h17v5l-8 20h-6l8-19H16z',
    },
  },
  agricola: {
    name: 'Agricola', players: '1–4',
    icon: {
      tile: '#7A5A24', shape: 'M24 6l18 14v22H6V20z',
      accent: '#F0B83C', accentShape: 'M22.500 40V26c-5 0-7-3-7-7 5 0 7 2 8.500 5 1.500-3 3.500-5 8.500-5 0 4-2 7-7 7v14z',
    },
  },
  scythe: {
    name: 'Scythe', players: '1–5',
    icon: {
      tile: '#7C2F2A', shape: 'M12 14h24v16H12zM14 30h7v13h-7zM27 30h7v13h-7zM5 16h5v15H5zM38 16h5v15h-5z',
      accent: '#F0B83C', accentShape: 'M18 5h12v7H18zM18 19h12v4H18z',
    },
  },
  cascadia: {
    name: 'Cascadia', players: '1–4',
    icon: {
      tile: '#2D6673', shape: 'M3 40l14-26 8 14 5-8 15 20z',
      accent: '#F0B83C', accentShape: 'M34 6a5 5 0 1 1 0 10a5 5 0 1 1 0-10z',
    },
  },
  'sushi-go': {
    name: 'Sushi Go!', players: '2–5',
    icon: {
      tile: '#B34A5A', shape: 'M24 6a18 18 0 1 1 0 36a18 18 0 1 1 0-36z',
      accent: '#F0B83C', accentShape: 'M24 16a8 8 0 1 1 0 16a8 8 0 1 1 0-16z',
    },
  },
  'sushi-go-party': {
    name: 'Sushi Go Party!', players: '2–8',
    icon: {
      tile: '#2F7F79', shape: 'M6 22h36a18 18 0 0 1-36 0z',
      accent: '#F0B83C', accentShape: 'M15 8a5 5 0 1 1 0 10a5 5 0 1 1 0-10zM33 8a5 5 0 1 1 0 10a5 5 0 1 1 0-10z',
    },
  },
  'fantasy-realms': {
    name: 'Fantasy Realms', players: '2–6',
    icon: {
      tile: '#4A3A7C', shape: 'M7 10h16v26H7zM25 10h16v26H25z',
      accent: '#F0B83C', accentShape: 'M24 8l4 10 11 1-8 7 2 11-9-6-9 6 2-11-8-7 11-1z',
    },
  },
  'skull-king': {
    name: 'Skull King', players: '2–8',
    icon: {
      tile: '#2F3B45', shape: 'M24 12c10 0 16 6 16 14 0 5-3 8-6 10v7H14v-7c-3-2-6-5-6-10 0-8 6-14 16-14zM15 24v7h6v-7zM27 24v7h6v-7z',
      accent: '#F0B83C', accentShape: 'M12 4l6 4 6-5 6 5 6-4-2 8H14z',
    },
  },
  wizard: {
    name: 'Wizard', players: '3–6',
    icon: {
      tile: '#27568A', shape: 'M27 5l10 28H11zM5 35h38v6H5z',
      accent: '#F0B83C', accentShape: 'M24 17l2 5 5 .500-4 3.500 1.500 5-4.500-3-4.500 3 1.500-5-4-3.500 5-.500z',
    },
  },
  splendor: {
    name: 'Splendor', players: '2–4',
    icon: {
      tile: '#2E4A7D', shape: 'M14 8h20l9 12-19 22L5 20z',
      accent: '#F0B83C', accentShape: 'M17 20h14l-7 15zM17 11h14l3 6H14z',
    },
  },
  'splendor-duel': {
    name: 'Splendor Duel', players: '2',
    icon: {
      tile: '#6A2F5B', shape: 'M12 9h24l7 11-19 21L5 20z',
      accent: '#F0B83C', accentShape: 'M12 30V17l6 5 6-9 6 9 6-5v13z',
    },
  },
  kingdomino: {
    name: 'Kingdomino', players: '2–4',
    icon: {
      tile: '#4E7A2F', shape: 'M6 24h36v18H6z',
      accent: '#F0B83C', accentShape: 'M10 21V7l7 6 7-8 7 8 7-6v14z',
    },
  },
  qwixx: {
    name: 'Qwixx', players: '2–5',
    icon: {
      tile: '#B23A3A', shape: 'M9 6h30v36H9z',
      accent: '#F0B83C', accentShape: 'M16 14l3-3 5 5 5-5 3 3-5 5 5 5-3 3-5-5-5 5-3-3 5-5zM14 33h20v4H14z',
    },
  },
  yahtzee: {
    name: 'Yahtzee', players: '1–6',
    icon: {
      tile: '#A5342F', shape: 'M6 6h22v22H6zM22 31h20v12H22zM31 17h11v11H31z',
      accent: '#A5342F', accentShape: 'M12 9.5a2.5 2.5 0 1 1 0 5.0a2.5 2.5 0 1 1 0-5.0zM22 9.5a2.5 2.5 0 1 1 0 5.0a2.5 2.5 0 1 1 0-5.0zM17 14.5a2.5 2.5 0 1 1 0 5.0a2.5 2.5 0 1 1 0-5.0zM12 19.5a2.5 2.5 0 1 1 0 5.0a2.5 2.5 0 1 1 0-5.0zM22 19.5a2.5 2.5 0 1 1 0 5.0a2.5 2.5 0 1 1 0-5.0zM28 34.5a2.5 2.5 0 1 1 0 5.0a2.5 2.5 0 1 1 0-5.0zM36 34.5a2.5 2.5 0 1 1 0 5.0a2.5 2.5 0 1 1 0-5.0zM36.5 20.0a2.5 2.5 0 1 1 0 5.0a2.5 2.5 0 1 1 0-5.0z',
    },
  },
  patchwork: {
    name: 'Patchwork', players: '2',
    icon: {
      tile: '#3F6E8C', shape: 'M6 6h17v17H6zM25 25h17v17H25z',
      accent: '#F0B83C', accentShape: 'M25 6h17v17H25zM6 25h17v17H6z',
    },
  },
  'forest-shuffle': {
    name: 'Forest Shuffle', players: '2–5',
    icon: {
      tile: '#2F6B46', shape: 'M16 5l11 14h-5l8 12H2l8-12H5zM13 31h6v11h-6z',
      accent: '#F0B83C', accentShape: 'M35 14l8 11h-4l6 9H25l6-9h-4zM33 34h4v8h-4z',
    },
  },
  calico: {
    name: 'Calico', players: '1–4',
    icon: {
      tile: '#8A4B6B', shape: 'M9 6l9 7h12l9-7v21a15 15 0 0 1-30 0z',
      accent: '#F0B83C', accentShape: 'M16 20h5v5h-5zM27 20h5v5h-5zM21 30h6l-3 4z',
    },
  },
  'point-salad': {
    name: 'Point Salad', players: '2–6',
    icon: {
      tile: '#5B8A2E', shape: 'M4 23h40a20 20 0 0 1-40 0z',
      accent: '#F0B83C', accentShape: 'M15 7a7 7 0 1 1 0 14a7 7 0 1 1 0-14zM31 5a8 8 0 1 1 0 16a8 8 0 1 1 0-16z',
    },
  },
  faraway: {
    name: 'Faraway', players: '2–6',
    icon: {
      tile: '#2A6C7E', shape: 'M4 38l12-20 8 11 7-13 13 22z',
      accent: '#F0B83C', accentShape: 'M12 6a5 5 0 1 1 0 10a5 5 0 1 1 0-10z',
    },
  },
  'great-western-trail': {
    name: 'Great Western Trail', players: '2–4',
    icon: {
      tile: '#8A5429', shape: 'M5 10c4 6 9 7 13 7h12c4 0 9-1 13-7 1 9-3 14-9 15l-4 16H18l-4-16C8 24 4 19 5 10z',
      accent: '#F0B83C', accentShape: 'M18 24h4v4h-4zM26 24h4v4h-4zM19 35h10v4H19z',
    },
  },
  'lost-ruins-of-arnak': {
    name: 'Lost Ruins of Arnak', players: '1–4',
    icon: {
      tile: '#356B4F', shape: 'M20 8h8v7h6v8h6v8h5v10H3V31h5v-8h6v-8h6z',
      accent: '#F0B83C', accentShape: 'M20 29h8v12h-8z',
    },
  },
  'brass-birmingham': {
    name: 'Brass: Birmingham', players: '2–4',
    icon: {
      tile: '#4A4238', shape: 'M5 42V22l11 7v-7l11 7V8h9v14l7 0v20z',
      accent: '#F0B83C', accentShape: 'M10 34h6v4h-6zM21 34h6v4h-6zM32 34h6v4h-6z',
    },
  },
  viticulture: {
    name: 'Viticulture', players: '1–6',
    icon: {
      tile: '#6B2C4A', shape: 'M16 12a6 6 0 1 1 0 12a6 6 0 1 1 0-12zM32 12a6 6 0 1 1 0 12a6 6 0 1 1 0-12zM24 12a6 6 0 1 1 0 12a6 6 0 1 1 0-12zM20 21a6 6 0 1 1 0 12a6 6 0 1 1 0-12zM28 21a6 6 0 1 1 0 12a6 6 0 1 1 0-12zM24 30a6 6 0 1 1 0 12a6 6 0 1 1 0-12z',
      accent: '#7FA650', accentShape: 'M23 4h3v5c4-4 9-4 12-2-2 5-8 6-14 4z',
    },
  },
  earth: {
    name: 'Earth', players: '1–5',
    icon: {
      tile: '#3A6B7A', shape: 'M24 5a19 19 0 1 1 0 38a19 19 0 1 1 0-38z',
      accent: '#8DBB5C', accentShape: 'M12 13c6-5 11-2 11 2s-6 4-6 9-7 2-9-1 1-8 4-10zM28 22c6-3 12 0 12 5s-6 12-10 11-1-7-3-9-3-5 1-7z',
    },
  },
  seti: {
    name: 'SETI', players: '1–4',
    icon: {
      tile: '#2C3566', shape: 'M7 12a22 22 0 0 0 29 29zM20 33l4 10H12z',
      accent: '#F0B83C', accentShape: 'M22 24l11-11 3 3-11 11zM36 7a5 5 0 1 1 0 10a5 5 0 1 1 0-10z',
    },
  },
  '6-nimmt': {
    name: '6 nimmt!', players: '2–10',
    icon: {
      tile: '#7A3B8C', shape: 'M5 8c3 6 8 7 12 7h14c4 0 9-1 12-7 2 9-2 14-8 15l-5 18H18l-5-18C7 22 3 17 5 8z',
      accent: '#F0B83C', accentShape: 'M17 23h5v4h-5zM26 23h5v4h-5zM20 34h8v3h-8z',
    },
  },
  hearts: {
    name: 'Hearts', players: '3–6',
    icon: {
      tile: '#A82F45', shape: 'M24 42C10 32 5 25 5 17a10 10 0 0 1 19-4 10 10 0 0 1 19 4c0 8-5 15-19 25z',
      accent: '#F0B83C', accentShape: 'M24 16l3 6 6 1-4 4 1 6-6-3-6 3 1-6-4-4 6-1z',
    },
  },
  uno: {
    name: 'UNO', players: '2–10',
    icon: {
      tile: '#B5302B', shape: 'M12 5h24v38H12z',
      accent: '#F0B83C', accentShape: 'M24 12a8 12 0 1 1 0 24a8 12 0 1 1 0-24z',
    },
  },
  rummikub: {
    name: 'Rummikub', players: '2–6',
    icon: {
      tile: '#2D5C9E', shape: 'M5 12h11v24H5zM18.500 12h11v24h-11z',
      accent: '#F0B83C', accentShape: 'M32 12h11v24H32z',
    },
  },
  qwirkle: {
    name: 'Qwirkle', players: '2–4',
    icon: {
      tile: '#33383F', shape: 'M6 6h17v17H6zM25 6h17v17H25zM6 25h17v17H6zM25 25h17v17H25z',
      accent: '#F0B83C', accentShape: 'M14.5 9.5a5 5 0 1 1 0 10a5 5 0 1 1 0-10zM33.500 9l6 5.500-6 5.500-6-5.500zM10 29h9v9h-9zM33.500 28l6 10h-12z',
    },
  },
  'phase-10': {
    name: 'Phase 10', players: '2–6',
    icon: {
      tile: '#1F6F8B', shape: 'M8 7h14v34H8zM26 7h14v34H26z',
      accent: '#F0B83C', accentShape: 'M13 14h5v20h-5zM30 14h6v20h-6z',
    },
  },
  tarot: {
    name: 'Tarot', players: '3–5',
    icon: {
      tile: '#5A3A86', shape: 'M12 4h24v40H12z',
      accent: '#F0B83C', accentShape: 'M24 11l3 8 8 1-6 6 2 9-7-5-7 5 2-9-6-6 8-1z',
    },
  },
  belote: {
    name: 'Belote', players: '2',
    icon: {
      tile: '#8C2F39', shape: 'M7 9h20v30H7z',
      accent: '#F0B83C', accentShape: 'M29 12h13v27H29zM17 17l5 7-5 7-5-7z',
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
