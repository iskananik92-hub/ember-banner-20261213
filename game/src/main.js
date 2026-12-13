// main.js — boot, turn engine, input and HUD composition for Ember Banner.
// Pure rules live in combat.js/ai.js/pathfind.js; painting in render.js.
import { BOARD_X, BOARD_Y, TILE, PANEL_X, VIEW_W, COLORS, tileCenter, manhattan, ROUND_CAP } from './config.js';
import { makeRng } from './random.js';
import { terrainAt, terrainCodeAt } from './terrain.js';
import { CLASSES, effectiveSpeed, effectiveMove } from './units.js';
import { MAPS, createBattle, livingUnits, unitAt, unitById, checkBattleEnd } from './maps.js';
import { reachableTiles, findPath, attackTilesFrom, canAttackFrom } from './pathfind.js';
import { damagePreview, effectiveRangeMax, resolveAttack, resolveAbility, roundUpkeep } from './combat.js';
import { chooseAction, applyAction } from './ai.js';
import { drawBoard, drawRibbon, drawPanel, drawTitle, drawEndScreen, drawUnitFigure, text } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { shotSetup } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let screen = 'title';           // title | battle | end
let state = null;
let rng = makeRng((Date.now() % 2147483647) || 7);
let campaign = { mapIndex: 0, bonuses: {}, snapshot: {} };
let queue = [], queueIndex = 0, active = null;
let mode = 'move';              // move | act | ability
let hasMoved = false, hasActed = false, preMovePos = null, rogueBonusMove = false;
let hover = null, cursor = { x: 2, y: 4 }, targetId = null;
let floaters = [], particles = [], busy = false;
let uiMove = null, uiAttack = null, uiHeal = null, abilityArea = null;
let currentButtons = [], endStats = null, shotMode = false, showMoveOverride = false;
let initialEnemies = 0;

const cloneBonuses = (b) => JSON.parse(JSON.stringify(b));
function logLine(str) { state.log.push(str); if (state.log.length > 30) state.log.shift(); }

// ---------- battle lifecycle ----------
function startCampaign() {
  campaign = { mapIndex: 0, bonuses: {}, snapshot: {} };
  startBattle(0);
}
function startBattle(mapIndex) {
  campaign.mapIndex = mapIndex;
  campaign.snapshot = cloneBonuses(campaign.bonuses);
  rng = makeRng((Date.now() % 2147483647) || 7);
  state = createBattle(mapIndex, campaign.bonuses, rng);
  initialEnemies = livingUnits(state, 'enemy').length;
  floaters = []; particles = []; targetId = null; busy = false;
  logLine(`${state.mapName} — ${state.objective}`);
  screen = 'battle';
  buildQueue();
  beginActivation();
}
function buildQueue() {
  queue = livingUnits(state)
    .sort((a, b) => (effectiveSpeed(b) + rng()) - (effectiveSpeed(a) + rng()))
    .map((u) => u.id);
  queueIndex = 0;
}
function ribbonUnits() {
  const rest = queue.slice(queueIndex).map((id) => unitById(state, id)).filter((u) => u?.alive);
  if (rest.length < 8) {
    const nextRound = livingUnits(state)
      .filter((u) => !rest.includes(u))
      .sort((a, b) => effectiveSpeed(b) - effectiveSpeed(a));
    return [...rest, ...nextRound];
  }
  return rest;
}
function beginActivation() {
  if (checkBattleEnd(state)) return finishBattle();
  while (queueIndex < queue.length && !unitById(state, queue[queueIndex])?.alive) queueIndex++;
  if (queueIndex >= queue.length) return endRound();
  active = unitById(state, queue[queueIndex]);
  hasMoved = false; hasActed = false; preMovePos = null; rogueBonusMove = false;
  mode = 'move'; targetId = null;
  cursor = { x: active.x, y: active.y };
  refreshOverlays();
  if (active.team === 'enemy' && !shotMode) runEnemyActivation(active);
}
async function endRound() {
  busy = true;
  const events = roundUpkeep(state);
  await playEvents(events);
  state.round += 1;
  busy = false;
  if (state.round > ROUND_CAP && !state.over) { // cap forces a resolution
    const hpFrac = (team) => livingUnits(state, team)
      .reduce((s, u) => s + u.hp / u.maxHp, 0);
    state.over = hpFrac('hero') >= hpFrac('enemy') ? 'victory' : 'defeat';
    logLine('The valley decides by who still stands strongest.');
  }
  if (checkBattleEnd(state)) return finishBattle();
  logLine(`— Round ${state.round} —`);
  buildQueue();
  beginActivation();
}
function endActivation() {
  if (checkBattleEnd(state)) return finishBattle();
  queueIndex += 1;
  beginActivation();
}
function finishBattle() {
  const heroes = livingUnits(state, 'hero');
  const mvp = [...state.units].filter((u) => u.team === 'hero')
    .sort((a, b) => (b.damageDealt + b.healed) - (a.damageDealt + a.healed))[0];
  endStats = {
    rounds: state.round, heroesAlive: heroes.length,
    enemiesDefeated: initialEnemies - livingUnits(state, 'enemy').length,
    mvp: mvp ? `${mvp.name} (${mvp.damageDealt} dmg, ${mvp.kills} kills)` : '—',
    heroDamage: state.stats.heroDamage,
  };
  screen = 'end';
  if (state.over === 'victory') sfx.victory(); else sfx.defeat();
}
function advanceCampaign() {
  // Surviving heroes level up: +4 max HP each map, +1 atk before the finale.
  for (const hero of livingUnits(state, 'hero')) {
    const b = campaign.bonuses[hero.cls] ?? { hp: 0, atk: 0, level: 1 };
    b.hp += 4; b.level += 1;
    if (campaign.mapIndex === 1) b.atk += 1;
    campaign.bonuses[hero.cls] = b;
  }
  startBattle(campaign.mapIndex + 1);
}

// ---------- overlays ----------
function refreshOverlays() {
  uiMove = null; uiAttack = null; uiHeal = null; abilityArea = null;
  if (!active?.alive || active.team !== 'hero') return;
  if (mode === 'move' || showMoveOverride) uiMove = reachableTiles(state, active).stops;
  if (mode === 'ability' && (active.ability === 'volley' || active.ability === 'nova')) {
    uiAttack = [];
    for (let y = 0; y < state.rows; y++) for (let x = 0; x < state.cols; x++) {
      const d = manhattan(active, { x, y });
      if (d >= 2 && d <= 4) uiAttack.push({ x, y });
    }
  } else if (mode !== 'ability') {
    uiAttack = attackTilesFrom(state, active, active.x, active.y, effectiveRangeMax(state, active));
  }
  if (active.ability === 'mend' && mode === 'ability') {
    uiHeal = livingUnits(state, 'hero')
      .filter((u) => manhattan(active, u) <= 2).map((u) => ({ x: u.x, y: u.y }));
  }
}
function hoverPath() {
  if (!active || active.team !== 'hero' || mode !== 'move' || !hover || busy) return null;
  if (!uiMove?.has(`${hover.x},${hover.y}`)) return null;
  return findPath(state, active, hover.x, hover.y);
}
function previewTarget() {
  if (!active || active.team !== 'hero' || hasActed) return null;
  const hovered = hover ? unitAt(state, hover.x, hover.y) : null;
  const foe = (hovered?.team === 'enemy' ? hovered : null) ?? unitById(state, targetId);
  if (!foe?.alive) return null;
  const bonus = mode === 'ability' && active.ability === 'backstab' ? { bonusDmg: 5, bonusHit: 10 } : {};
  if (mode === 'ability' && active.ability !== 'backstab') return null;
  if (!canAttackFrom(state, active, foe, active.x, active.y, effectiveRangeMax(state, active))) return null;
  return { foe, preview: damagePreview(state, active, foe, bonus) };
}

// ---------- feedback ----------
function burst(tileX, tileY, colors, n = 26, spread = 70) {
  const { px, py } = tileCenter(tileX, tileY);
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, d = rng() * spread;
    particles.push({ x: px + Math.cos(a) * d, y: py + Math.sin(a) * d * 0.8 - rng() * 26,
      vx: Math.cos(a) * 0.6, vy: -0.7 - rng(), r: 2 + rng() * 3.4, life: 1,
      color: colors[i % colors.length] });
  }
}
function addFloater(x, y, str, color, size = 27) {
  const { px, py } = tileCenter(x, y);
  floaters.push({ x: px, y: py - 58, str, color, size, life: 1.25 });
}
async function playEvents(events) {
  for (const ev of events) {
    if (ev.type === 'hit' || ev.type === 'counter') { addFloater(ev.x, ev.y, `-${ev.amount}`, '#ffffff'); sfx.hit(); burst(ev.x, ev.y, ['#ffd166', '#ff9f1c'], 12, 42); }
    else if (ev.type === 'crit') { addFloater(ev.x, ev.y, `CRIT -${ev.amount}!`, '#ffd166', 33); sfx.crit(); burst(ev.x, ev.y, ['#ffd166', '#ffffff'], 22, 58); }
    else if (ev.type === 'miss') { addFloater(ev.x, ev.y, `MISS — ${ev.why}`, '#ffe9a3', 22); sfx.miss(); }
    else if (ev.type === 'heal') { addFloater(ev.x, ev.y, `+${ev.amount}`, '#7be0a3'); sfx.heal(); burst(ev.x, ev.y, ['#7be0a3', '#fff3c4'], 18, 46); }
    else if (ev.type === 'burn') { addFloater(ev.x, ev.y, `-${ev.amount} burn`, '#ff7b33', 22); burst(ev.x, ev.y, ['#ff7b33', '#ffb347'], 14, 40); }
    else if (ev.type === 'death') { addFloater(ev.x, ev.y, `${ev.name} falls!`, '#ff8a7a', 24); sfx.death(); burst(ev.x, ev.y, ['#ff6b5e', '#8d8578'], 30, 66); }
    else if (ev.type === 'nova') { sfx.nova(); burst(ev.x, ev.y, ['#ffb347', '#ff7b33', '#ffd166'], 52, 96); }
    else if (ev.type === 'volley') { sfx.volley(); burst(ev.x, ev.y, ['#d9c9a3', '#ffffff'], 30, 80); }
    else if (ev.type === 'hex') { addFloater(ev.x, ev.y, 'SLOWED!', '#7be0a3', 24); sfx.hex(); burst(ev.x, ev.y, ['#7be0a3', '#233d33'], 20, 50); }
    else if (ev.type === 'rally') { addFloater(ev.x, ev.y, 'RALLIED!', '#ffd166', 26); burst(ev.x, ev.y, ['#ffd166', '#ffb347'], 34, 88); }
  }
  if (events.length) await sleep(shotMode ? 0 : 620);
}
async function animateMove(unit, path) {
  if (!path || path.length < 2) { unit.drawX = unit.x; unit.drawY = unit.y; return; }
  sfx.move();
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i], steps = 7;
    for (let s = 1; s <= steps; s++) {
      unit.drawX = from.x + (to.x - from.x) * (s / steps);
      unit.drawY = from.y + (to.y - from.y) * (s / steps);
      await sleep(16);
    }
  }
  unit.drawX = unit.x; unit.drawY = unit.y;
}

// ---------- activations ----------
async function runEnemyActivation(unit) {
  busy = true;
  await sleep(420);
  if (!unit.alive || state.over) { busy = false; return endActivation(); }
  const action = chooseAction(state, unit);
  const found = findPath(state, unit, action.moveTo.x, action.moveTo.y);
  unit.x = action.moveTo.x; unit.y = action.moveTo.y;
  await animateMove(unit, found?.path);
  const events = applyAction(state, unit, action, rng);
  await playEvents(events);
  busy = false;
  endActivation();
}
async function heroMoveTo(tile) {
  const found = findPath(state, active, tile.x, tile.y);
  if (!found) return;
  busy = true;
  preMovePos = { x: active.x, y: active.y };
  active.x = tile.x; active.y = tile.y;
  await animateMove(active, found.path);
  hasMoved = true;
  busy = false;
  if (rogueBonusMove) { rogueBonusMove = false; return endActivation(); }
  mode = 'act';
  refreshOverlays();
}
async function heroAttack(foe) {
  busy = true; hasActed = true; targetId = null;
  const events = resolveAttack(state, active, foe, rng);
  if (active.rangeMax > 1) burst(foe.x, foe.y, ['#d9c9a3', '#ffffff'], 10, 36);
  await playEvents(events);
  busy = false;
  endActivation();
}
async function heroAbility(target) {
  busy = true; hasActed = true; targetId = null;
  const wasBackstab = active.ability === 'backstab';
  const events = resolveAbility(state, active, target, rng);
  await playEvents(events);
  busy = false;
  if (wasBackstab && active.alive && !state.over) {
    rogueBonusMove = true; hasMoved = false; mode = 'move';
    logLine(`${active.name} slips away after the strike — move again!`);
    refreshOverlays();
    return;
  }
  endActivation();
}
function heroWait() {
  logLine(`${active.name} waits, watching the field.`);
  endActivation();
}
function heroUndoMove() {
  if (!preMovePos || hasActed) return;
  active.x = preMovePos.x; active.y = preMovePos.y;
  active.drawX = active.x; active.drawY = active.y;
  hasMoved = false; preMovePos = null; mode = 'move';
  refreshOverlays();
  sfx.select();
}
function startAbility() {
  if (!active || active.cd > 0 || hasActed || busy) return;
  if (active.ability === 'cleave' || active.ability === 'rally') return heroAbility(null);
  mode = 'ability';
  refreshOverlays();
  sfx.select();
}

// ---------- input ----------
function tileFromEvent(ev) {
  const rect = canvas.getBoundingClientRect();
  const px = (ev.clientX - rect.left) * (1280 / rect.width);
  const py = (ev.clientY - rect.top) * (720 / rect.height);
  const x = Math.floor((px - BOARD_X) / TILE), y = Math.floor((py - BOARD_Y) / TILE);
  return { px, py, tile: x >= 0 && y >= 0 && x < 13 && y < 9 ? { x, y } : null };
}
function clickTile(tile) {
  if (screen !== 'battle' || busy || !active || active.team !== 'hero' || state.over) return;
  cursor = { ...tile };
  const clicked = unitAt(state, tile.x, tile.y);
  if (mode === 'ability') {
    if (active.ability === 'volley' || active.ability === 'nova') {
      const d = manhattan(active, tile);
      if (d >= 2 && d <= 4) return heroAbility({ x: tile.x, y: tile.y });
    } else if (active.ability === 'mend') {
      if (clicked?.team === 'hero' && manhattan(active, clicked) <= 2) return heroAbility(clicked);
    } else if (active.ability === 'hex') {
      if (clicked?.team === 'enemy' && manhattan(active, clicked) <= 3) return heroAbility(clicked);
    } else if (active.ability === 'backstab') {
      if (clicked?.team === 'enemy' && manhattan(active, clicked) === 1) {
        if (targetId === clicked.id) return heroAbility(clicked);
        targetId = clicked.id; sfx.select(); return;
      }
    }
    return;
  }
  if (clicked?.team === 'enemy' && !hasActed) {
    if (canAttackFrom(state, active, clicked, active.x, active.y, effectiveRangeMax(state, active))) {
      if (targetId === clicked.id) return heroAttack(clicked);
      targetId = clicked.id; sfx.select(); return;
    }
    targetId = clicked.id; sfx.select(); return; // inspect out-of-range foe
  }
  if (mode === 'move' && !hasMoved && uiMove?.has(`${tile.x},${tile.y}`)) {
    targetId = null;
    return heroMoveTo(tile);
  }
}
canvas.addEventListener('mousemove', (ev) => {
  const { tile } = tileFromEvent(ev);
  hover = tile;
  if (tile) cursor = { ...tile };
  if (mode === 'ability' && active && (active.ability === 'volley' || active.ability === 'nova') && tile) {
    abilityArea = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = tile.x + dx, y = tile.y + dy;
      if (x >= 0 && y >= 0 && x < 13 && y < 9) abilityArea.push({ x, y });
    }
  }
});
canvas.addEventListener('click', (ev) => {
  const { px, py, tile } = tileFromEvent(ev);
  const btn = currentButtons.find((b) => !b.disabled && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
  if (btn) return btn.onClick();
  if (tile) clickTile(tile);
});
window.addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if (key === 'm') { setMuted(!isMuted()); return; }
  if (screen === 'title' && (key === 'enter' || key === ' ')) return startCampaign();
  if (screen !== 'battle' || busy) return;
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[key]) {
    ev.preventDefault();
    cursor = { x: Math.max(0, Math.min(12, cursor.x + moves[key][0])),
      y: Math.max(0, Math.min(8, cursor.y + moves[key][1])) };
    hover = { ...cursor };
  } else if (key === 'enter') clickTile(cursor);
  else if (key === 'escape') {
    if (mode === 'ability') { mode = hasMoved ? 'act' : 'move'; refreshOverlays(); }
    targetId = null;
  } else if (key === 'tab') {
    ev.preventDefault();
    const heroes = livingUnits(state, 'hero');
    const idx = heroes.findIndex((h) => h.x === cursor.x && h.y === cursor.y);
    const next = heroes[(idx + 1) % heroes.length];
    if (next) { cursor = { x: next.x, y: next.y }; hover = { ...cursor }; sfx.select(); }
  } else if (key === ' ' && active?.team === 'hero') { ev.preventDefault(); heroWait(); }
  else if (key === 'e' && active?.team === 'hero') endActivation();
});

// ---------- HUD composition ----------
function wrap(str, maxChars) {
  const words = str.split(' '), lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > maxChars) { lines.push(line.trim()); line = w; }
    else line += ' ' + w;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}
function composePanel() {
  const lines = [], buttons = [];
  const innerX = PANEL_X + 16, innerW = VIEW_W - PANEL_X - 40;
  lines.push({ str: 'OBJECTIVE', size: 13, color: COLORS.dim, bold: true, gap: 20 });
  for (const l of wrap(state.objective, 34)) lines.push({ str: l, size: 16, color: COLORS.amber, bold: true, gap: 21 });
  lines.push({ rule: true, gap: 14 });

  const shown = active?.team === 'hero' ? active : (hover ? unitAt(state, hover.x, hover.y) : null) ?? active;
  if (shown) {
    const cls = CLASSES[shown.cls];
    lines.push({ str: `${shown.team === 'hero' ? '▶' : '✕'} ${shown.name} — ${cls.label}${shown.level > 1 ? ` Lv${shown.level}` : ''}`,
      size: 20, bold: true, color: shown.team === 'hero' ? COLORS.hero : COLORS.enemy, gap: 26 });
    lines.push({ str: `HP ${shown.hp}/${shown.maxHp}   ATK ${shown.atk}   DEF ${shown.def}`, size: 16, gap: 22 });
    lines.push({ str: `Move ${effectiveMove(shown)}   Range ${shown.rangeMin}–${shown.rangeMax}   Speed ${effectiveSpeed(shown)}`, size: 16, gap: 22 });
    const status = [shown.burn ? '🔥 burning' : '', shown.slow ? '❄ slowed' : '', shown.rallied ? '★ rallied' : ''].filter(Boolean).join('  ');
    lines.push({ str: `✦ ${shown.abilityName}${shown.cd > 0 ? ` (ready in ${shown.cd})` : ' (ready)'}${status ? '  ' + status : ''}`,
      size: 16, color: COLORS.amber, bold: true, gap: 21 });
    for (const l of wrap(cls.abilityBlurb, 36)) lines.push({ str: l, size: 14, color: COLORS.dim, gap: 18 });
  }
  lines.push({ rule: true, gap: 14 });

  const pv = previewTarget();
  if (pv) {
    const { foe, preview } = pv;
    lines.push({ str: `⚔ ${active.name} → ${foe.name}`, size: 18, bold: true, color: '#fff', gap: 24 });
    lines.push({ str: `Hit ${preview.hit}%   Dmg ${preview.dmgMin}–${preview.dmgMax}   Crit ${preview.crit}%`,
      size: 18, bold: true, color: preview.lethal ? '#7be0a3' : COLORS.parchment, gap: 23 });
    for (const mod of preview.mods) lines.push({ str: `· ${mod}`, size: 14, color: COLORS.dim, gap: 18 });
    for (const l of wrap(preview.lethal ? '☠ LETHAL — this can finish them!' : `Why it might miss: ${preview.missReason}`, 38)) {
      lines.push({ str: l, size: 14, color: preview.lethal ? '#7be0a3' : '#ffe9a3', gap: 18 });
    }
    lines.push({ str: preview.counter ? '⚠ They can counterattack!' : 'No counterattack possible.',
      size: 14, color: preview.counter ? '#ff8a7a' : COLORS.dim, gap: 19 });
    buttons.push({ id: 'attack', label: mode === 'ability' ? `✦ Backstab — ${preview.hit}%` : `⚔ Attack — ${preview.hit}% · ${preview.dmgMin}–${preview.dmgMax} dmg`,
      x: innerX, y: 404, w: innerW, h: 46, primary: true,
      onClick: () => mode === 'ability' ? heroAbility(foe) : heroAttack(foe) });
  } else if (hover) {
    const terr = terrainAt(state, hover.x, hover.y);
    const unit = unitAt(state, hover.x, hover.y);
    lines.push({ str: `${terr.name}${unit ? ` — ${unit.name}` : ''}`, size: 17, bold: true, gap: 23 });
    for (const l of wrap(terr.blurb, 36)) lines.push({ str: l, size: 14, color: COLORS.dim, gap: 18 });
    if (mode === 'ability' && active?.team === 'hero') {
      lines.push({ str: `Choose a target for ${active.abilityName}…`, size: 15, color: COLORS.amber, gap: 20 });
    } else if (active?.team === 'hero' && !hasMoved) {
      lines.push({ str: 'Blue tiles: move · Red ring: attack range', size: 14, color: COLORS.dim, gap: 18 });
      lines.push({ str: 'Click a foe to preview, again to strike.', size: 14, color: COLORS.dim, gap: 18 });
    }
  }
  if (!pv) {
    lines.push({ rule: true, gap: 12 });
    lines.push({ str: 'Forest cover · Hill +range · Ruins block sight', size: 13, color: COLORS.dim, gap: 17 });
    lines.push({ str: 'Fort heals · Flank for +15 hit, +2 dmg', size: 13, color: COLORS.dim, gap: 17 });
  }

  const heroTurn = active?.team === 'hero' && !busy && !state.over;
  buttons.push({ id: 'ability', label: active?.team === 'hero'
      ? `✦ ${active.abilityName}${active.cd > 0 ? ` (${active.cd})` : ''}` : '✦ Ability',
    x: innerX, y: 462, w: innerW, h: 46, disabled: !heroTurn || active.cd > 0 || hasActed,
    onClick: startAbility });
  buttons.push({ id: 'wait', label: '⏳ Wait', x: innerX, y: 518, w: innerW / 2 - 5, h: 44,
    disabled: !heroTurn, onClick: heroWait });
  buttons.push({ id: 'undo', label: '↩ Undo move', x: innerX + innerW / 2 + 5, y: 518, w: innerW / 2 - 5, h: 44,
    disabled: !heroTurn || !preMovePos || hasActed, onClick: heroUndoMove });
  buttons.push({ id: 'end', label: 'End activation (E)', x: innerX, y: 572, w: innerW / 2 - 5, h: 44, size: 15,
    disabled: !heroTurn, onClick: endActivation });
  buttons.push({ id: 'mute', label: isMuted() ? '🔇 Sound off' : '🔊 Sound on',
    x: innerX + innerW / 2 + 5, y: 572, w: innerW / 2 - 5, h: 44, size: 15,
    onClick: () => setMuted(!isMuted()) });
  return { lines, buttons };
}
function drawLog() {
  const last = state.log.slice(-4);
  const w = 486, h = 26 + last.length * 20, x = BOARD_X + 8, y = 712 - h - 6;
  ctx.fillStyle = 'rgba(18,12,7,0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,0.4)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.stroke();
  last.forEach((line, i) => text(ctx, line, x + 14, y + 22 + i * 20, 15,
    i === last.length - 1 ? COLORS.parchment : COLORS.dim));
}
function titleButtons() {
  return [
    { id: 'start', label: '⚑  Start Campaign — Map 1', x: 440, y: 528, w: 400, h: 56, primary: true, onClick: startCampaign },
    { id: 'mute', label: isMuted() ? '🔇 Sound off' : '🔊 Sound on', x: 515, y: 598, w: 250, h: 46,
      onClick: () => setMuted(!isMuted()) },
  ];
}
function endButtons() {
  const victory = state.over === 'victory';
  const lastMap = campaign.mapIndex >= MAPS.length - 1;
  const buttons = [];
  if (victory && !lastMap) buttons.push({ id: 'next', label: `⚑  Next: ${MAPS[campaign.mapIndex + 1].name}`,
    x: 430, y: 498, w: 420, h: 54, primary: true, onClick: advanceCampaign });
  else if (victory) buttons.push({ id: 'again', label: '⚑  Campaign complete — play again',
    x: 430, y: 498, w: 420, h: 54, primary: true, onClick: startCampaign });
  else buttons.push({ id: 'retry', label: '↩  Retry this map', x: 470, y: 498, w: 340, h: 54, primary: true,
    onClick: () => { campaign.bonuses = cloneBonuses(campaign.snapshot); startBattle(campaign.mapIndex); } });
  buttons.push({ id: 'title', label: 'Title screen', x: 540, y: 562, w: 200, h: 42,
    onClick: () => { screen = 'title'; } });
  return buttons;
}

// ---------- screenshot states ----------
function applyShot(name) {
  const setup = shotSetup(name);
  if (!setup) return false;
  shotMode = true;
  campaign = { mapIndex: setup.mapIndex,
    bonuses: setup.mapIndex === 2
      ? Object.fromEntries(['knight', 'archer', 'mage', 'cleric', 'rogue'].map((c) => [c, { hp: 8, atk: 1, level: 3 }]))
      : {},
    snapshot: {} };
  rng = makeRng(20261213);
  state = createBattle(setup.mapIndex, campaign.bonuses, rng);
  initialEnemies = livingUnits(state, 'enemy').length;
  setup.mutate(state);
  state.log = [...setup.log];
  active = state.units.find((u) => u.cls === setup.activeCls && u.team === 'hero');
  const others = livingUnits(state).filter((u) => u.id !== active.id)
    .sort((a, b) => effectiveSpeed(b) - effectiveSpeed(a));
  queue = [active.id, ...others.map((u) => u.id)];
  queueIndex = 0;
  mode = setup.mode; hasMoved = mode === 'act'; hasActed = false;
  showMoveOverride = setup.showMove;
  floaters = setup.floaters; particles = setup.particles;
  if (setup.targetCls) {
    const foe = state.units.find((u) => u.cls === setup.targetCls && u.team === 'enemy' && u.alive);
    targetId = foe?.id ?? null;
    if (foe) hover = { x: foe.x, y: foe.y };
  }
  cursor = { x: active.x, y: active.y };
  refreshOverlays();
  if (setup.abilityAreaCenter) {
    const c = setup.abilityAreaCenter;
    abilityArea = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) abilityArea.push({ x: c.x + dx, y: c.y + dy });
    hover = { ...c };
  }
  screen = setup.screen;
  if (screen === 'end') finishBattle();
  return true;
}

// ---------- render loop ----------
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(50, now - lastTime) / 1000;
  lastTime = now;
  if (!shotMode) {
    floaters = floaters.filter((f) => (f.life -= dt) > 0);
    for (const f of floaters) f.y -= dt * 34;
    particles = particles.filter((p) => (p.life -= dt * 0.9) > 0);
    for (const p of particles) { p.x += (p.vx ?? 0); p.y += (p.vy ?? -0.4); }
    if (state) for (const u of state.units) {
      u.flash = Math.max(0, u.flash - dt * 3);
      u.shake = Math.max(0, u.shake - dt * 2.4);
      if (!u.alive) u.fade = Math.min(1, u.fade + dt * 0.8);
    }
  }
  if (screen === 'title') {
    currentButtons = titleButtons();
    drawTitle(ctx, now, currentButtons);
    const heroes = ['knight', 'archer', 'mage', 'cleric', 'rogue'];
    heroes.forEach((cls, i) => {
      const dummy = { id: i + 1, cls, team: 'hero' };
      drawUnitFigure(ctx, dummy, 440 + i * 100, 478, 0.92, now);
    });
  } else if (state) {
    const pathInfo = hoverPath();
    const pv = previewTarget();
    drawBoard(ctx, state, {
      moveTiles: uiMove, attackTiles: uiAttack, healTiles: uiHeal, abilityArea,
      hover, cursor, path: pathInfo?.path, pathCost: pathInfo?.cost,
      activeId: active?.id, targetId: pv?.foe.id ?? targetId,
      floaters, particles,
    }, now);
    drawRibbon(ctx, state, ribbonUnits(), now);
    const panel = composePanel();
    drawPanel(ctx, panel);
    drawLog();
    if (screen === 'end') {
      currentButtons = endButtons();
      drawEndScreen(ctx, state, state.over === 'victory', endStats, currentButtons, now);
    } else currentButtons = panel.buttons;
  }
  requestAnimationFrame(frame);
}

const shotName = new URLSearchParams(location.search).get('shot');
if (!shotName || !applyShot(shotName)) screen = 'title';
requestAnimationFrame(frame);
