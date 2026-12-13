// maps.js — the three linked campaign maps and battle-state construction.
import { makeUnit } from './units.js';
import { COLS, ROWS } from './config.js';

// Legend: . plain  F forest  H hill  ~ river  R ruins  T fort  (13 wide × 9 tall)
export const MAPS = [
  {
    name: 'Map 1 · The Burning Ford',
    objective: 'Rout the Ashen Host — defeat every enemy.',
    objectiveKind: 'rout',
    grid: [
      '....F...H....',
      '..F....~~.F..',
      '.....F.~~....',
      '.H...R.~~..H.',
      '....F.....T..',
      '..F....~~....',
      '.....H.~~..F.',
      '.F.....~~....',
      '....F...H....',
    ],
    heroes: [['knight', 'Ser Bram', 2, 4], ['archer', 'Wren', 1, 2], ['mage', 'Odessa', 1, 6],
      ['cleric', 'Maren', 0, 4], ['rogue', 'Fenn', 2, 7]],
    enemies: [['brute', 'Ash Brute', 9, 3], ['brute', 'Ash Brute', 10, 6],
      ['cultArcher', 'Cult Archer', 11, 2], ['cultArcher', 'Cult Archer', 11, 6],
      ['hexer', 'Hexer', 9, 4], ['brute', 'Ash Brute', 9, 5], ['brute', 'Ash Brute', 10, 1], ['cultArcher', 'Cult Archer', 12, 4]],
  },
  {
    name: 'Map 2 · Ruins of Bellwatch',
    objective: 'Rout the Ashen Host among the ruins.',
    objectiveKind: 'rout',
    grid: [
      '..F..R...R.F.',
      '....R.F...H..',
      '.H....R..F...',
      '...F..T..R...',
      '..R...F....F.',
      '....H...R....',
      '.F...R...F.H.',
      '...H...R.....',
      '..F..R....F..',
    ],
    heroes: [['knight', 'Ser Bram', 2, 4], ['archer', 'Wren', 1, 1], ['mage', 'Odessa', 1, 7],
      ['cleric', 'Maren', 0, 4], ['rogue', 'Fenn', 2, 6]],
    enemies: [['brute', 'Ash Brute', 9, 2], ['brute', 'Ash Brute', 10, 5],
      ['cultArcher', 'Cult Archer', 12, 1], ['cultArcher', 'Cult Archer', 12, 7],
      ['hexer', 'Hexer', 10, 3], ['hexer', 'Hexer', 11, 6], ['brute', 'Ash Brute', 9, 7]],
  },
  {
    name: 'Map 3 · The Warlord’s Banner',
    objective: 'Defeat the Ash Warlord beneath his banner!',
    objectiveKind: 'boss',
    grid: [
      '....F...H..F.',
      '..H....F.....',
      '.....R...R...',
      '.F...R.T.R.H.',
      '....F..T...F.',
      '..F....R.....',
      '.....H...R...',
      '.H.....F...H.',
      '....F.....F..',
    ],
    heroes: [['knight', 'Ser Bram', 2, 4], ['archer', 'Wren', 1, 2], ['mage', 'Odessa', 1, 6],
      ['cleric', 'Maren', 0, 4], ['rogue', 'Fenn', 2, 7]],
    enemies: [['warlord', 'Ash Warlord', 11, 4], ['brute', 'Ash Brute', 9, 3],
      ['brute', 'Ash Brute', 9, 5], ['cultArcher', 'Cult Archer', 12, 1],
      ['cultArcher', 'Cult Archer', 12, 7], ['hexer', 'Hexer', 10, 6],
      ['brute', 'Ash Brute', 8, 4]],
  },
];

export function createBattle(mapIndex, heroBonuses = {}, rng = null) {
  const map = MAPS[mapIndex];
  const units = [];
  for (const [cls, name, x, y] of map.heroes) units.push(makeUnit(cls, name, 'hero', x, y, heroBonuses[cls] ?? {}));
  for (const [cls, name, x, y] of map.enemies) units.push(makeUnit(cls, name, 'enemy', x, y));
  return {
    mapIndex, mapName: map.name, objective: map.objective, objectiveKind: map.objectiveKind,
    grid: map.grid.map((row) => row.padEnd(COLS, '.').slice(0, COLS).split('')),
    cols: COLS, rows: ROWS, units, round: 1, queue: [], queueIndex: 0,
    log: [], over: null, rng, stats: { heroDamage: 0, enemyDamage: 0 },
  };
}
export const livingUnits = (state, team) => state.units.filter((u) => u.alive && (!team || u.team === team));
export const unitAt = (state, x, y) => state.units.find((u) => u.alive && u.x === x && u.y === y) ?? null;
export const unitById = (state, id) => state.units.find((u) => u.id === id) ?? null;

export function checkBattleEnd(state) {
  if (state.over) return state.over;
  const heroes = livingUnits(state, 'hero').length;
  const enemies = livingUnits(state, 'enemy');
  if (heroes === 0) state.over = 'defeat';
  else if (state.objectiveKind === 'boss' && !enemies.some((u) => u.cls === 'warlord')) state.over = 'victory';
  else if (enemies.length === 0) state.over = 'victory';
  return state.over;
}
