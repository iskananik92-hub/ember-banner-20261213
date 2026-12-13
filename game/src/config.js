// config.js — board geometry, palette and tuning constants for Ember Banner.
export const COLS = 13;
export const ROWS = 9;
export const TILE = 72;
export const BOARD_X = 8;
export const BOARD_Y = 64;
export const PANEL_X = 952;
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const ROUND_CAP = 40; // hard cap so a battle always terminates

export const COLORS = {
  ink: '#1c140d', panel: 'rgba(24,16,10,0.88)', panelEdge: '#8a5a2b',
  amber: '#ffb347', parchment: '#f3e2c2', dim: '#c9b18c',
  hero: '#ffd166', heroRing: '#ff9f1c', enemy: '#ff6b5e', enemyRing: '#e63946',
  moveTile: 'rgba(80,190,255,0.30)', attackTile: 'rgba(255,60,40,0.30)',
  healTile: 'rgba(110,255,170,0.40)', cursor: '#ffffff',
};

export const tileCenter = (x, y) => ({
  px: BOARD_X + x * TILE + TILE / 2,
  py: BOARD_Y + y * TILE + TILE / 2,
});
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
