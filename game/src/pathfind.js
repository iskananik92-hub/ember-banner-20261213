// pathfind.js — Dijkstra movement range, path reconstruction, line of sight.
import { inBounds, manhattan } from './config.js';
import { isPassable, moveCostInto, blocksSight } from './terrain.js';
import { unitAt } from './maps.js';
import { effectiveMove } from './units.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const tileKey = (x, y) => `${x},${y}`;

// Every tile `unit` can stop on this activation, with its movement cost.
// Allies may be passed through but not stopped on; enemies block entirely.
export function reachableTiles(state, unit) {
  const budget = effectiveMove(unit);
  const dist = new Map([[tileKey(unit.x, unit.y), 0]]);
  const prev = new Map();
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > dist.get(tileKey(cur.x, cur.y))) continue;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny) || !isPassable(state, nx, ny)) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.team !== unit.team) continue;
      const cost = cur.cost + moveCostInto(state, nx, ny);
      if (cost > budget) continue;
      const key = tileKey(nx, ny);
      if (cost < (dist.get(key) ?? Infinity)) {
        dist.set(key, cost);
        prev.set(key, tileKey(cur.x, cur.y));
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  const stops = new Map();
  for (const [key, cost] of dist) {
    const [x, y] = key.split(',').map(Number);
    const occupant = unitAt(state, x, y);
    if (occupant && occupant.id !== unit.id) continue; // cannot stop on anyone
    stops.set(key, { x, y, cost });
  }
  return { stops, dist, prev };
}

export function findPath(state, unit, tx, ty) {
  const { stops, prev } = reachableTiles(state, unit);
  const key = tileKey(tx, ty);
  if (!stops.has(key)) return null;
  const path = [];
  let cur = key;
  while (cur) {
    const [x, y] = cur.split(',').map(Number);
    path.unshift({ x, y });
    cur = prev.get(cur);
  }
  return { path, cost: stops.get(key).cost };
}

// Bresenham sight line; ruins block, endpoints never block their own shot.
export function lineOfSight(state, x0, y0, x1, y1) {
  let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy, x = x0, y = y0;
  for (let guard = 0; guard < 64; guard++) {
    if (x === x1 && y === y1) return true;
    if (!(x === x0 && y === y0) && blocksSight(state, x, y)) return false;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
  return true;
}

// Tiles a unit could attack from a given tile (range band + sight line).
export function attackTilesFrom(state, unit, fromX = unit.x, fromY = unit.y, rangeMax = null) {
  const max = rangeMax ?? unit.rangeMax;
  const tiles = [];
  for (let y = 0; y < state.rows; y++) for (let x = 0; x < state.cols; x++) {
    const d = manhattan({ x: fromX, y: fromY }, { x, y });
    if (d < unit.rangeMin || d > max) continue;
    if (d > 1 && !lineOfSight(state, fromX, fromY, x, y)) continue;
    tiles.push({ x, y });
  }
  return tiles;
}
export function canAttackFrom(state, attacker, defender, fromX = attacker.x, fromY = attacker.y, rangeMax = null) {
  const d = manhattan({ x: fromX, y: fromY }, defender);
  const max = rangeMax ?? attacker.rangeMax;
  if (d < attacker.rangeMin || d > max) return false;
  return d <= 1 || lineOfSight(state, fromX, fromY, defender.x, defender.y);
}
