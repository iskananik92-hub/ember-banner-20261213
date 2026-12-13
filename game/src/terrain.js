// terrain.js — the terrain table and what each tile does to movement and combat.
//   . plain   F forest   H hill   ~ water   R ruins (blocks sight)   T fort
export const TERRAIN = {
  '.': { name: 'Plain', cost: 1, cover: 0, def: 0, passable: true, blurb: 'Open ground.' },
  F: { name: 'Forest', cost: 2, cover: 20, def: 1, passable: true, blurb: 'Cost 2 · attackers −20 hit · +1 def.' },
  H: { name: 'Hill', cost: 2, cover: 0, def: 1, passable: true, blurb: 'Cost 2 · ranged +1 range, +10 hit · +1 def.' },
  '~': { name: 'River', cost: Infinity, cover: 0, def: 0, passable: false, blurb: 'Impassable water.' },
  R: { name: 'Ruins', cost: Infinity, cover: 0, def: 0, passable: false, blocksSight: true, blurb: 'Impassable · blocks line of sight.' },
  T: { name: 'Fort', cost: 1, cover: 10, def: 2, passable: true, heals: 4, blurb: 'Heals 4/round · −10 hit taken · +2 def.' },
};

export const terrainAt = (state, x, y) => TERRAIN[state.grid[y][x]] ?? TERRAIN['.'];
export const terrainCodeAt = (state, x, y) => state.grid[y][x];
export function moveCostInto(state, x, y) { return terrainAt(state, x, y).cost; }
export function isPassable(state, x, y) { return terrainAt(state, x, y).passable; }
export function coverBonus(state, x, y) { return terrainAt(state, x, y).cover; }
export function defenseBonus(state, x, y) { return terrainAt(state, x, y).def; }
export function blocksSight(state, x, y) { return !!terrainAt(state, x, y).blocksSight; }
// Ranged units standing on a hill reach one tile farther.
export function rangeBonusFrom(state, unit) {
  return unit.rangeMax > 1 && terrainCodeAt(state, unit.x, unit.y) === 'H' ? 1 : 0;
}
export function hitBonusFrom(state, unit) {
  return unit.rangeMax > 1 && terrainCodeAt(state, unit.x, unit.y) === 'H' ? 10 : 0;
}
