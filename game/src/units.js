// units.js — class tables for the Ember Banner company and the Ashen Host.
// Every class has one signature ability on a cooldown; stats are tuned by the
// AI-vs-AI simulation in the build notes (map 1 hero win rate target 45–75%).
export const CLASSES = {
  knight: { label: 'Knight', glyph: 'K', hp: 36, atk: 11, def: 4, hit: 88, crit: 8, spd: 5, move: 4,
    rangeMin: 1, rangeMax: 1, ability: 'cleave', abilityName: 'Cleave', cooldown: 3,
    abilityBlurb: 'Strike every adjacent enemy at 80% damage.',
    colors: { cloak: '#b8452e', armor: '#d9dee6', trim: '#ffb347', skin: '#e8b98a' } },
  archer: { label: 'Archer', glyph: 'A', hp: 23, atk: 10, def: 2, hit: 90, crit: 14, spd: 7, move: 5,
    rangeMin: 2, rangeMax: 3, ability: 'volley', abilityName: 'Volley', cooldown: 3,
    abilityBlurb: 'Rain arrows on a 3×3 area at range (65% damage).',
    colors: { cloak: '#3f7d4e', armor: '#7a5230', trim: '#ffe08a', skin: '#c98d5f' } },
  mage: { label: 'Mage', glyph: 'M', hp: 21, atk: 12, def: 1, hit: 86, crit: 10, spd: 6, move: 4,
    rangeMin: 1, rangeMax: 2, ability: 'nova', abilityName: 'Ember Nova', cooldown: 4,
    abilityBlurb: 'Blast a 3×3 area and set enemies burning (3/round, 2 rounds).',
    colors: { cloak: '#5b3a8e', armor: '#3a2a5e', trim: '#ff9f1c', skin: '#f0c8a0' } },
  cleric: { label: 'Cleric', glyph: 'C', hp: 25, atk: 7, def: 2, hit: 85, crit: 5, spd: 6, move: 4,
    rangeMin: 1, rangeMax: 2, ability: 'mend', abilityName: 'Mend', cooldown: 2,
    abilityBlurb: 'Heal an ally for 12 and cleanse burn/slow.',
    colors: { cloak: '#e8e0cc', armor: '#c9a227', trim: '#fff3c4', skin: '#8a5a3b' } },
  rogue: { label: 'Rogue', glyph: 'R', hp: 24, atk: 10, def: 2, hit: 92, crit: 22, spd: 9, move: 6,
    rangeMin: 1, rangeMax: 1, ability: 'backstab', abilityName: 'Backstab', cooldown: 2,
    abilityBlurb: 'Flanking strike: +5 damage, then move again after attacking.',
    colors: { cloak: '#2e3440', armor: '#4c566a', trim: '#88c0d0', skin: '#d9a066' } },
  brute: { label: 'Ash Brute', glyph: 'B', hp: 32, atk: 10, def: 2, hit: 82, crit: 8, spd: 4, move: 4,
    rangeMin: 1, rangeMax: 1, ability: 'cleave', abilityName: 'Sweep', cooldown: 3,
    abilityBlurb: 'Sweep every adjacent foe.',
    colors: { cloak: '#4a3a32', armor: '#6e5646', trim: '#ff6b5e', skin: '#9c7a5c' } },
  cultArcher: { label: 'Cult Archer', glyph: 'a', hp: 22, atk: 9, def: 1, hit: 86, crit: 10, spd: 7, move: 5,
    rangeMin: 2, rangeMax: 3, ability: 'volley', abilityName: 'Ash Volley', cooldown: 3,
    abilityBlurb: 'Rain ash arrows on a 3×3 area.',
    colors: { cloak: '#5e2a2a', armor: '#3d2020', trim: '#ffb347', skin: '#b98a68' } },
  hexer: { label: 'Hexer', glyph: 'X', hp: 22, atk: 9, def: 1, hit: 88, crit: 6, spd: 8, move: 4,
    rangeMin: 1, rangeMax: 2, ability: 'hex', abilityName: 'Withering Hex', cooldown: 3,
    abilityBlurb: 'Slow a foe: −2 move, −3 speed for 2 rounds.',
    colors: { cloak: '#233d33', armor: '#16261f', trim: '#7be0a3', skin: '#a8b8a0' } },
  warlord: { label: 'Ash Warlord', glyph: 'W', hp: 50, atk: 12, def: 4, hit: 88, crit: 12, spd: 6, move: 4,
    rangeMin: 1, rangeMax: 1, ability: 'rally', abilityName: 'Rally the Host', cooldown: 4,
    abilityBlurb: 'Nearby allies gain +2 atk, +10 hit for 2 rounds.',
    colors: { cloak: '#701f1f', armor: '#2b2b33', trim: '#ffd166', skin: '#c9a07a' } },
};

let nextId = 1;
export function makeUnit(cls, name, team, x, y, bonus = {}) {
  const c = CLASSES[cls];
  const maxHp = c.hp + (bonus.hp ?? 0);
  return {
    id: nextId++, cls, name, team, x, y,
    hp: maxHp, maxHp, level: bonus.level ?? 1,
    atk: c.atk + (bonus.atk ?? 0), def: c.def, hit: c.hit, crit: c.crit,
    spd: c.spd, move: c.move, rangeMin: c.rangeMin, rangeMax: c.rangeMax,
    ability: c.ability, abilityName: c.abilityName, cooldownMax: c.cooldown, cd: 0,
    burn: 0, slow: 0, rallied: 0, alive: true, kills: 0, damageDealt: 0, healed: 0,
    flash: 0, shake: 0, fade: 0, drawX: x, drawY: y,
  };
}
export const isHero = (u) => u.team === 'hero';
export function effectiveMove(u) { return Math.max(2, u.move - (u.slow > 0 ? 2 : 0)); }
export function effectiveSpeed(u) { return Math.max(1, u.spd - (u.slow > 0 ? 3 : 0)); }
export function effectiveAtk(u) { return u.atk + (u.rallied > 0 ? 2 : 0); }
export function effectiveHit(u) { return u.hit + (u.rallied > 0 ? 10 : 0); }
