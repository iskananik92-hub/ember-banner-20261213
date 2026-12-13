// render.js — all canvas painting: painterly tiles, class silhouettes,
// overlays that never hide the board, turn ribbon, side panel, end screens.
import { BOARD_X, BOARD_Y, TILE, PANEL_X, VIEW_W, VIEW_H, COLORS, tileCenter } from './config.js';
import { tileHash } from './random.js';
import { CLASSES } from './units.js';
import { terrainCodeAt } from './terrain.js';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
export function text(ctx, str, x, y, size = 16, color = COLORS.parchment, align = 'left', bold = false) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const TILE_BASE = {
  '.': ['#7fae56', '#74a24e', '#8ab863'], F: ['#4e7d3a', '#477335', '#568a40'],
  H: ['#a08b5a', '#97824f', '#ab9663'], '~': ['#2e6f9e', '#2a6694', '#3580b3'],
  R: ['#8d8578', '#827a6d', '#989082'], T: ['#9a8a6a', '#8f7f5e', '#a59472'],
};

function drawTile(ctx, state, x, y, time) {
  const code = terrainCodeAt(state, x, y);
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const variants = TILE_BASE[code];
  ctx.fillStyle = variants[Math.floor(tileHash(x, y) * 3)];
  ctx.fillRect(px, py, TILE, TILE);
  // Bevel: lit top edge, shaded bottom edge — readable grid without harsh lines.
  ctx.fillStyle = 'rgba(255,255,230,0.16)'; ctx.fillRect(px, py, TILE, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.20)'; ctx.fillRect(px, py + TILE - 3, TILE, 3);
  ctx.strokeStyle = 'rgba(30,40,20,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  const cx = px + TILE / 2, cy = py + TILE / 2;
  if (code === '.' || code === 'F') { // grass tufts
    ctx.strokeStyle = 'rgba(46,90,32,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const gx = px + 8 + tileHash(x, y, i + 1) * (TILE - 16);
      const gy = py + 10 + tileHash(x, y, i + 9) * (TILE - 18);
      ctx.beginPath(); ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 3, gy - 7); ctx.moveTo(gx, gy); ctx.lineTo(gx + 3, gy - 8); ctx.stroke();
    }
  }
  if (code === 'F') { // forest canopy
    for (const [ox, oy, r] of [[-16, 10, 19], [15, 8, 17], [0, -13, 21]]) {
      ctx.fillStyle = '#5a4028'; ctx.fillRect(cx + ox - 3, cy + oy + r - 6, 6, 12);
      const grad = ctx.createRadialGradient(cx + ox - 6, cy + oy - 7, 4, cx + ox, cy + oy, r + 4);
      grad.addColorStop(0, '#6fae4e'); grad.addColorStop(1, '#2f5c26');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2); ctx.fill();
    }
  } else if (code === 'H') { // hill mound + stones
    ctx.fillStyle = 'rgba(120,100,60,0.8)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 14, 30, 17, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = 'rgba(190,170,120,0.9)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 6, 19, 10, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#7d7466';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(px + 14 + tileHash(x, y, i + 20) * 44, py + 44 + tileHash(x, y, i + 30) * 18, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (code === '~') { // river shimmer
    ctx.strokeStyle = 'rgba(190,230,255,0.65)'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 20 + Math.sin(time / 600 + x + i) * 2;
      ctx.beginPath();
      ctx.arc(px + 18 + (i % 2) * 22, wy, 11, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  } else if (code === 'R') { // ruined walls
    ctx.fillStyle = '#6f675c';
    ctx.fillRect(px + 7, py + 22, 26, 42); ctx.fillRect(px + 38, py + 12, 27, 52);
    ctx.fillStyle = '#8d8578';
    ctx.fillRect(px + 7, py + 22, 26, 8); ctx.fillRect(px + 38, py + 12, 27, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(px + 16, py + 40, 9, 13); ctx.fillRect(px + 47, py + 34, 9, 15);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.5;
    for (const yy of [38, 50]) { ctx.beginPath(); ctx.moveTo(px + 7, py + yy); ctx.lineTo(px + 65, py + yy); ctx.stroke(); }
  } else if (code === 'T') { // fort: stone platform, tower, amber banner
    ctx.fillStyle = '#7d7466'; ctx.fillRect(px + 6, py + 40, TILE - 12, 26);
    ctx.fillStyle = '#989082'; ctx.fillRect(px + 6, py + 40, TILE - 12, 6);
    ctx.fillStyle = '#6f675c'; ctx.fillRect(cx - 13, py + 14, 26, 34);
    ctx.fillStyle = '#8d8578'; ctx.fillRect(cx - 16, py + 9, 32, 9);
    ctx.strokeStyle = '#4a3421'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, py + 10); ctx.lineTo(cx, py - 2); ctx.stroke();
    const wave = Math.sin(time / 280 + x) * 3;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(cx, py - 2); ctx.lineTo(cx + 22, py + 3 + wave); ctx.lineTo(cx, py + 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a2410'; ctx.fillRect(cx - 5, py + 28, 10, 20);
  }
}

// Distinct silhouette per class — gear first, so classes read at a glance.
export function drawUnitFigure(ctx, unit, px, py, scale = 1, time = 0) {
  const c = CLASSES[unit.cls].colors;
  const big = unit.cls === 'warlord' ? 1.28 : unit.cls === 'brute' ? 1.14 : 1;
  const s = scale * big;
  const bob = Math.sin(time / 500 + unit.id * 1.7) * 1.5 * s;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.scale(s, s);
  if (unit.cls === 'warlord') { // great banner behind the boss
    ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-16, 22); ctx.lineTo(-16, -44); ctx.stroke();
    ctx.fillStyle = '#701f1f';
    ctx.beginPath(); ctx.moveTo(-16, -44); ctx.lineTo(16, -38); ctx.lineTo(10, -20); ctx.lineTo(-16, -24);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(-2, -33, 5, 0, Math.PI * 2); ctx.fill();
  }
  // Cloak / body
  ctx.fillStyle = c.cloak;
  ctx.beginPath();
  ctx.moveTo(-13, 24); ctx.quadraticCurveTo(-15, -6, -7, -14);
  ctx.lineTo(7, -14); ctx.quadraticCurveTo(15, -6, 13, 24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = c.armor;
  ctx.beginPath(); ctx.ellipse(0, 2, 9, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.trim; ctx.fillRect(-9, 8, 18, 3.5); // belt / sash
  // Head
  ctx.fillStyle = c.skin;
  ctx.beginPath(); ctx.arc(0, -20, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.arc(-3, -20, 1.4, 0, Math.PI * 2); ctx.arc(3, -20, 1.4, 0, Math.PI * 2); ctx.fill();

  const steel = '#cfd6e4', wood = '#7a5230';
  if (unit.cls === 'knight' || unit.cls === 'warlord') {
    ctx.fillStyle = steel; // helm + plume
    ctx.beginPath(); ctx.arc(0, -22, 9.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = unit.cls === 'warlord' ? '#ffd166' : '#e63946';
    ctx.beginPath(); ctx.ellipse(0, -33, 4, 7, 0, 0, Math.PI * 2); ctx.fill();
    if (unit.cls === 'warlord') { // horns
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-8, -27); ctx.quadraticCurveTo(-17, -30, -18, -38); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -27); ctx.quadraticCurveTo(17, -30, 18, -38); ctx.stroke();
    }
    ctx.fillStyle = unit.cls === 'warlord' ? '#4a2020' : '#8a3324'; // shield
    roundRect(ctx, -21, -8, 15, 26, 5); ctx.fill();
    ctx.strokeStyle = c.trim; ctx.lineWidth = 2.5; roundRect(ctx, -21, -8, 15, 26, 5); ctx.stroke();
    ctx.fillStyle = c.trim; ctx.beginPath(); ctx.arc(-13.5, 4, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = steel; ctx.lineWidth = 4; // sword
    ctx.beginPath(); ctx.moveTo(11, 8); ctx.lineTo(24, -14); ctx.stroke();
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(7, 3); ctx.lineTo(15, 9); ctx.stroke();
  } else if (unit.cls === 'archer' || unit.cls === 'cultArcher') {
    ctx.fillStyle = c.cloak; // hood
    ctx.beginPath(); ctx.arc(0, -21, 10.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.strokeStyle = wood; ctx.lineWidth = 4; // bow
    ctx.beginPath(); ctx.arc(14, -2, 17, -Math.PI * 0.45, Math.PI * 0.45); ctx.stroke();
    ctx.strokeStyle = '#eee'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(25, -14); ctx.lineTo(25, 10); ctx.stroke();
    ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 2.5; // nocked arrow
    ctx.beginPath(); ctx.moveTo(6, -2); ctx.lineTo(27, -2); ctx.stroke();
    ctx.fillStyle = wood; ctx.fillRect(-15, -12, 6, 16); // quiver
  } else if (unit.cls === 'mage' || unit.cls === 'hexer') {
    if (unit.cls === 'mage') { // pointed hat
      ctx.fillStyle = c.cloak;
      ctx.beginPath(); ctx.moveTo(-11, -25); ctx.lineTo(3, -48); ctx.lineTo(12, -25); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c.trim; ctx.fillRect(-12, -27, 24, 4);
    } else { // hexer mask + antler circlet
      ctx.fillStyle = '#d8d2c0';
      ctx.beginPath(); ctx.ellipse(0, -20, 7.5, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#16261f';
      ctx.beginPath(); ctx.arc(-3, -21, 1.8, 0, Math.PI * 2); ctx.arc(3, -21, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c9b18c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-6, -28); ctx.lineTo(-13, -40); ctx.moveTo(6, -28); ctx.lineTo(13, -40); ctx.stroke();
    }
    ctx.strokeStyle = wood; ctx.lineWidth = 4; // staff
    ctx.beginPath(); ctx.moveTo(15, 24); ctx.lineTo(17, -26); ctx.stroke();
    const orb = unit.cls === 'mage' ? '#ff9f1c' : '#7be0a3';
    const glow = ctx.createRadialGradient(17, -31, 1, 17, -31, 12);
    glow.addColorStop(0, '#fff6dd'); glow.addColorStop(0.4, orb); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(17, -31, 12, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'cleric') {
    ctx.strokeStyle = '#ffe9a3'; ctx.lineWidth = 3.5; // halo
    ctx.beginPath(); ctx.ellipse(0, -34, 10, 3.6, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = wood; ctx.lineWidth = 4; // mace
    ctx.beginPath(); ctx.moveTo(12, 12); ctx.lineTo(20, -10); ctx.stroke();
    ctx.fillStyle = '#c9a227';
    ctx.beginPath(); ctx.arc(21, -14, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.fillRect(-3, -8, 6, 16); ctx.fillRect(-8, -3, 16, 6); // sun cross
  } else if (unit.cls === 'rogue') {
    ctx.fillStyle = c.cloak; // deep hood + mask
    ctx.beginPath(); ctx.arc(0, -21, 11, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    ctx.fillStyle = '#1c222c'; ctx.fillRect(-7, -19, 14, 7);
    ctx.strokeStyle = steel; ctx.lineWidth = 3.5; // twin daggers
    ctx.beginPath(); ctx.moveTo(-12, 6); ctx.lineTo(-22, -6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, 6); ctx.lineTo(22, -6); ctx.stroke();
  } else if (unit.cls === 'brute') {
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 4; // horned helm
    ctx.beginPath(); ctx.moveTo(-7, -27); ctx.quadraticCurveTo(-16, -28, -17, -36); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(7, -27); ctx.quadraticCurveTo(16, -28, 17, -36); ctx.stroke();
    ctx.fillStyle = c.armor; // huge pauldrons
    ctx.beginPath(); ctx.arc(-14, -10, 9, 0, Math.PI * 2); ctx.arc(14, -10, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = wood; ctx.lineWidth = 4.5; // axe
    ctx.beginPath(); ctx.moveTo(13, 16); ctx.lineTo(22, -16); ctx.stroke();
    ctx.fillStyle = steel;
    ctx.beginPath(); ctx.moveTo(22, -22); ctx.quadraticCurveTo(34, -14, 24, -4); ctx.lineTo(19, -12);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawUnitOnBoard(ctx, unit, time, ui) {
  const { px, py } = tileCenter(unit.drawX, unit.drawY);
  const shakeX = unit.shake > 0 ? Math.sin(time / 28) * 4 * unit.shake : 0;
  ctx.save();
  if (!unit.alive) ctx.globalAlpha = Math.max(0, 1 - unit.fade);
  // Soft shadow + team ring
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(px + shakeX, py + 27, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.team === 'hero' ? COLORS.heroRing : COLORS.enemyRing;
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.ellipse(px + shakeX, py + 26, 25, 9, 0, 0, Math.PI * 2); ctx.stroke();
  if (ui.activeId === unit.id && unit.alive) { // pulsing active ring
    const r = 30 + Math.sin(time / 220) * 3;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(px, py + 26, r, r * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(px - 8, py - 52); ctx.lineTo(px + 8, py - 52); ctx.lineTo(px, py - 40);
    ctx.closePath(); ctx.fill();
  }
  if (ui.targetId === unit.id) {
    ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(px, py - 4, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  drawUnitFigure(ctx, unit, px + shakeX, py + 4, 1, time);
  if (unit.flash > 0) {
    ctx.globalAlpha *= unit.flash * 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(px + shakeX, py, 30, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = unit.alive ? 1 : Math.max(0, 1 - unit.fade);
  }
  if (unit.alive) { // HP bar + status icons
    const w = 52, frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(px - w / 2 - 1, py - 44, w + 2, 9);
    ctx.fillStyle = frac > 0.5 ? '#6fe07a' : frac > 0.25 ? '#ffb347' : '#ff5147';
    ctx.fillRect(px - w / 2, py - 43, w * frac, 7);
    text(ctx, `${unit.hp}`, px, py - 39.5, 10, '#fff', 'center', true);
    let iconX = px - w / 2;
    const icons = [];
    if (unit.burn > 0) icons.push(['🔥', '#ff7b33']);
    if (unit.slow > 0) icons.push(['❄', '#9adcff']);
    if (unit.rallied > 0) icons.push(['★', '#ffd166']);
    for (const [glyph] of icons) { text(ctx, glyph, iconX + 6, py - 55, 13, '#fff', 'center'); iconX += 15; }
  }
  ctx.restore();
}

export function drawBoard(ctx, state, ui, time) {
  // Backdrop: smoky valley gradient + distant ember hills
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, '#2b1d12'); bg.addColorStop(0.5, '#1c140d'); bg.addColorStop(1, '#120d08');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let y = 0; y < state.rows; y++) for (let x = 0; x < state.cols; x++) drawTile(ctx, state, x, y, time);
  // Board frame
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 4;
  ctx.strokeRect(BOARD_X - 2, BOARD_Y - 2, state.cols * TILE + 4, state.rows * TILE + 4);

  const paintTiles = (tiles, fill, edge) => {
    for (const t of tiles) {
      const px = BOARD_X + t.x * TILE, py = BOARD_Y + t.y * TILE;
      ctx.fillStyle = fill; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = edge; ctx.lineWidth = 2;
      ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    }
  };
  if (ui.attackTiles) paintTiles(ui.attackTiles, COLORS.attackTile, 'rgba(255,140,120,0.95)');
  if (ui.moveTiles) paintTiles([...ui.moveTiles.values()], COLORS.moveTile, 'rgba(160,225,255,0.9)');
  if (ui.healTiles) paintTiles(ui.healTiles, COLORS.healTile, 'rgba(170,255,205,0.95)');
  if (ui.abilityArea) paintTiles(ui.abilityArea, 'rgba(255,159,28,0.45)', '#ffb347');

  if (ui.path && ui.path.length > 1) { // path preview with cost
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.setLineDash([2, 9]); ctx.lineCap = 'round';
    ctx.beginPath();
    ui.path.forEach((p, i) => {
      const { px, py } = tileCenter(p.x, p.y);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke(); ctx.setLineDash([]);
    const end = ui.path[ui.path.length - 1];
    const { px, py } = tileCenter(end.x, end.y);
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.beginPath(); ctx.arc(px + 22, py - 22, 13, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${ui.pathCost}`, px + 22, py - 22, 15, '#fff', 'center', true);
  }
  if (ui.hover) {
    const px = BOARD_X + ui.hover.x * TILE, py = BOARD_Y + ui.hover.y * TILE;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5;
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
  }
  if (ui.cursor) { // keyboard cursor corners
    const px = BOARD_X + ui.cursor.x * TILE, py = BOARD_Y + ui.cursor.y * TILE, L = 16;
    ctx.strokeStyle = COLORS.cursor; ctx.lineWidth = 4;
    for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + TILE, py, -1, 1], [px, py + TILE, 1, -1], [px + TILE, py + TILE, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx + dx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * L); ctx.stroke();
    }
  }
  const sorted = [...state.units].sort((a, b) => a.drawY - b.drawY);
  for (const unit of sorted) if (unit.alive || unit.fade < 1) drawUnitOnBoard(ctx, unit, time, ui);

  // Particles (embers, sparkles, arrow streaks)
  for (const p of ui.particles ?? []) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Floating combat text — damage, heals, and WHY a shot missed
  for (const f of ui.floaters ?? []) {
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    ctx.font = `bold ${f.size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText(f.str, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.str, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

// Turn-order ribbon: next 8 activations, team-coloured, active first.
export function drawRibbon(ctx, state, queueUnits, time) {
  ctx.fillStyle = COLORS.panel; ctx.fillRect(0, 0, VIEW_W, 56);
  ctx.fillStyle = COLORS.panelEdge; ctx.fillRect(0, 54, VIEW_W, 2);
  text(ctx, 'EMBER BANNER', 14, 28, 21, COLORS.amber, 'left', true);
  let x = 196;
  text(ctx, 'TURN ORDER', x, 28, 13, COLORS.dim, 'left', true);
  x += 96;
  queueUnits.slice(0, 8).forEach((unit, i) => {
    const cx = x + i * 62 + 26;
    ctx.fillStyle = i === 0 ? 'rgba(255,179,71,0.30)' : 'rgba(255,255,255,0.07)';
    roundRect(ctx, cx - 27, 4, 54, 48, 8); ctx.fill();
    ctx.strokeStyle = unit.team === 'hero' ? COLORS.heroRing : COLORS.enemyRing;
    ctx.lineWidth = i === 0 ? 3.5 : 2;
    roundRect(ctx, cx - 27, 4, 54, 48, 8); ctx.stroke();
    drawUnitFigure(ctx, unit, cx, 34, 0.52, time);
    const w = 40, frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(cx - w / 2, 45, w, 5);
    ctx.fillStyle = frac > 0.5 ? '#6fe07a' : '#ffb347'; ctx.fillRect(cx - w / 2, 45, w * frac, 5);
    if (i < 7) text(ctx, '›', cx + 31, 28, 20, COLORS.dim, 'center', true);
  });
  text(ctx, `Round ${state.round}`, VIEW_W - 16, 19, 19, COLORS.parchment, 'right', true);
  text(ctx, state.mapName, VIEW_W - 16, 40, 14, COLORS.dim, 'right');
}

// Side panel: main.js composes lines/buttons, render.js only paints them.
export function drawPanel(ctx, panel) {
  const x = PANEL_X, w = VIEW_W - PANEL_X - 8;
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, BOARD_Y, w, VIEW_H - BOARD_Y - 8, 12); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 2;
  roundRect(ctx, x, BOARD_Y, w, VIEW_H - BOARD_Y - 8, 12); ctx.stroke();
  let y = BOARD_Y + 26;
  for (const line of panel.lines) {
    if (line.rule) {
      ctx.fillStyle = 'rgba(255,179,71,0.35)'; ctx.fillRect(x + 14, y, w - 28, 1.5);
      y += line.gap ?? 12; continue;
    }
    text(ctx, line.str, line.align === 'center' ? x + w / 2 : x + 16, y,
      line.size ?? 16, line.color ?? COLORS.parchment, line.align ?? 'left', line.bold);
    y += line.gap ?? 23;
  }
  for (const btn of panel.buttons ?? []) {
    ctx.fillStyle = btn.disabled ? 'rgba(255,255,255,0.06)' : btn.primary ? '#a85b14' : 'rgba(255,179,71,0.16)';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 9); ctx.fill();
    ctx.strokeStyle = btn.disabled ? 'rgba(255,255,255,0.15)' : COLORS.amber; ctx.lineWidth = 2;
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 9); ctx.stroke();
    text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2, btn.size ?? 17,
      btn.disabled ? '#8d7c62' : '#fff6e6', 'center', true);
  }
}

export function drawTitle(ctx, time, buttons) {
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, '#3a2110'); bg.addColorStop(0.55, '#1c140d'); bg.addColorStop(1, '#0d0906');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Ember particles drifting up
  for (let i = 0; i < 70; i++) {
    const ex = (tileHash(i, 3) * VIEW_W + time / 40 * (0.4 + tileHash(i, 4))) % VIEW_W;
    const ey = VIEW_H - ((tileHash(i, 5) * VIEW_H + time / 14 * (0.5 + tileHash(i, 6))) % VIEW_H);
    ctx.fillStyle = `rgba(255,${140 + Math.floor(tileHash(i, 7) * 80)},60,${0.25 + tileHash(i, 8) * 0.6})`;
    ctx.beginPath(); ctx.arc(ex, ey, 1.6 + tileHash(i, 9) * 2.6, 0, Math.PI * 2); ctx.fill();
  }
  // Banner pole + flag
  ctx.strokeStyle = '#4a3421'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(640, 470); ctx.lineTo(640, 96); ctx.stroke();
  const wave = Math.sin(time / 300) * 8;
  ctx.fillStyle = '#a85b14';
  ctx.beginPath();
  ctx.moveTo(640, 100); ctx.quadraticCurveTo(760, 92 + wave, 852, 116 + wave);
  ctx.quadraticCurveTo(760, 150 + wave, 640, 168);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(716, 130 + wave * 0.6, 17, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'EMBER BANNER', 640, 238, 76, COLORS.amber, 'center', true);
  text(ctx, 'Hold the burning valley. Five heroes, three maps, one banner.', 640, 292, 22, COLORS.parchment, 'center');
  const lines = [
    'Turn order runs by speed — move, then attack, use an ability, or wait.',
    'Forest gives cover (−20 hit), hills extend ranged reach, forts heal.',
    'Flank enemies with an ally opposite for +15 hit and +2 damage.',
    'Mouse: click to move / target · Keys: WASD cursor, Enter confirm,',
    'Esc cancel, Tab cycle heroes, Space wait, E end activation, M mute.',
  ];
  lines.forEach((l, i) => text(ctx, l, 640, 348 + i * 30, 19, COLORS.dim, 'center'));
  for (const btn of buttons) {
    ctx.fillStyle = btn.primary ? '#a85b14' : 'rgba(255,179,71,0.16)';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 11); ctx.fill();
    ctx.strokeStyle = COLORS.amber; ctx.lineWidth = 2.5;
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 11); ctx.stroke();
    text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2, 22, '#fff6e6', 'center', true);
  }
}

export function drawEndScreen(ctx, state, victory, stats, buttons, time) {
  ctx.fillStyle = 'rgba(10,6,3,0.72)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 340, y = 118, w = 600, h = 484;
  ctx.fillStyle = COLORS.panel; roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = victory ? COLORS.amber : COLORS.enemyRing; ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  text(ctx, victory ? '⚑  VICTORY' : '✕  DEFEAT', 640, y + 62, 54,
    victory ? COLORS.amber : COLORS.enemy, 'center', true);
  text(ctx, victory ? 'The banner still flies over the valley.' : 'The Ashen Host takes the valley… this time.',
    640, y + 112, 20, COLORS.parchment, 'center');
  const rows = [
    ['Map', state.mapName], ['Rounds fought', `${stats.rounds}`],
    ['Heroes standing', `${stats.heroesAlive} / 5`], ['Enemies defeated', `${stats.enemiesDefeated}`],
    ['MVP', stats.mvp], ['Damage dealt by the company', `${stats.heroDamage}`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, x + 56, y + 168 + i * 40, 19, COLORS.dim);
    text(ctx, v, x + w - 56, y + 168 + i * 40, 19, COLORS.parchment, 'right', true);
  });
  for (const btn of buttons) {
    ctx.fillStyle = btn.primary ? '#a85b14' : 'rgba(255,179,71,0.16)';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 11); ctx.fill();
    ctx.strokeStyle = COLORS.amber; ctx.lineWidth = 2.5;
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 11); ctx.stroke();
    text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2, 20, '#fff6e6', 'center', true);
  }
}
