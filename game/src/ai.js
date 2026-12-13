// ai.js — one scorer drives the Ashen Host, the balance simulation's hero
// side, and the "auto" demo: expected damage, kills, terrain, exposure.
import { manhattan } from './config.js';
import { coverBonus, defenseBonus, terrainCodeAt } from './terrain.js';
import { livingUnits, unitById } from './maps.js';
import { reachableTiles, canAttackFrom } from './pathfind.js';
import { damagePreview, effectiveRangeMax, resolveAttack, resolveAbility } from './combat.js';

export function scoreTarget(state, unit, foe, fromX, fromY) {
  const p = damagePreview(state, unit, foe, { fromX, fromY });
  let score = p.expected * 2;
  if (p.lethal) score += 14;                       // finish wounded units
  if (foe.hp <= p.dmgMax) score += 5;
  if (foe.cls === 'cleric' || foe.cls === 'mage') score += 2.5; // priority targets
  if (foe.cls === 'warlord') score += 3;
  if (p.counter) score -= 2.2;                      // eating a counter hurts
  if (p.flanking) score += 2;
  return score;
}

function tileValue(state, unit, x, y, foes) {
  let v = coverBonus(state, x, y) / 14 + defenseBonus(state, x, y) * 0.7;
  if (terrainCodeAt(state, x, y) === 'H' && unit.rangeMax > 1) v += 2;
  if (terrainCodeAt(state, x, y) === 'T') v += 1;
  const nearest = Math.min(...foes.map((f) => manhattan({ x, y }, f)));
  v -= nearest * 1.05;                             // close the distance (anti-camp)
  // Exposure: foes who could reach and strike this tile next activation.
  let threat = 0;
  for (const f of foes) if (manhattan({ x, y }, f) <= f.move + f.rangeMax) threat += 1;
  v -= threat * (unit.hp < unit.maxHp * 0.4 ? 1.5 : 1.1);
  return v;
}

// Returns { moveTo, kind, targetId, tile, score } — kind: attack|ability|wait.
export function chooseAction(state, unit) {
  const foes = livingUnits(state, unit.team === 'hero' ? 'enemy' : 'hero');
  const allies = livingUnits(state, unit.team);
  const { stops } = reachableTiles(state, unit);
  let best = { moveTo: { x: unit.x, y: unit.y }, kind: 'wait', score: -Infinity };

  for (const stop of stops.values()) {
    const ground = tileValue(state, unit, stop.x, stop.y, foes);
    const consider = (cand) => { if (cand.score > best.score) best = cand; };
    consider({ moveTo: stop, kind: 'wait', score: ground - 4 });

    for (const foe of foes) {
      const rangeMax = effectiveRangeMax(state, unit, stop.x, stop.y);
      if (canAttackFrom(state, unit, foe, stop.x, stop.y, rangeMax)) {
        consider({ moveTo: stop, kind: 'attack', targetId: foe.id,
          score: ground + scoreTarget(state, unit, foe, stop.x, stop.y) });
        if (unit.ability === 'backstab' && unit.cd === 0 && manhattan(stop, foe) === 1) {
          const p = damagePreview(state, unit, foe, { fromX: stop.x, fromY: stop.y, bonusDmg: 5, bonusHit: 10 });
          consider({ moveTo: stop, kind: 'ability', targetId: foe.id,
            score: ground + p.expected * 2 + (p.lethal ? 14 : 0) + 3 });
        }
      }
    }

    if (unit.cd > 0) continue;
    if (unit.ability === 'cleave') {
      const adjacent = foes.filter((f) => manhattan(stop, f) === 1);
      if (adjacent.length >= 2) {
        const total = adjacent.reduce((s, f) => s + damagePreview(state, unit, f, { fromX: stop.x, fromY: stop.y, dmgScale: 0.8, noCounter: true }).expected, 0);
        consider({ moveTo: stop, kind: 'ability', score: ground + total * 2 + 4 });
      }
    } else if (unit.ability === 'volley' || unit.ability === 'nova') {
      for (const foe of foes) {
        const d = manhattan(stop, foe);
        if (d < 2 || d > 4) continue;
        const cluster = foes.filter((f) => Math.abs(f.x - foe.x) <= 1 && Math.abs(f.y - foe.y) <= 1);
        const total = cluster.reduce((s, f) => s + damagePreview(state, unit, f, { fromX: stop.x, fromY: stop.y, dmgScale: unit.ability === 'nova' ? 0.85 : 0.65, noCounter: true }).expected, 0);
        const bonus = unit.ability === 'nova' ? cluster.length * 2 : 0;
        if (cluster.length >= 2 || total > 7) {
          consider({ moveTo: stop, kind: 'ability', tile: { x: foe.x, y: foe.y }, score: ground + total * 2 + bonus });
        }
      }
    } else if (unit.ability === 'mend') {
      for (const ally of allies) {
        if (ally.id === unit.id || ally.hp > ally.maxHp * 0.62) continue;
        if (manhattan(stop, ally) <= 2) {
          consider({ moveTo: stop, kind: 'ability', targetId: ally.id,
            score: ground + (ally.maxHp - ally.hp) * 1.1 + 6 });
        }
      }
    } else if (unit.ability === 'hex') {
      const targets = foes.filter((f) => manhattan(stop, f) <= 3 && f.slow === 0)
        .sort((a, b) => b.spd - a.spd);
      if (targets.length) consider({ moveTo: stop, kind: 'ability', targetId: targets[0].id, score: ground + 9 });
    } else if (unit.ability === 'rally') {
      const near = allies.filter((a) => a.id !== unit.id && manhattan(stop, a) <= 3 && a.rallied === 0);
      if (near.length >= 2) consider({ moveTo: stop, kind: 'ability', score: ground + near.length * 4 });
    }
  }
  return best;
}

// Apply a chosen action (move, then act). Returns combat events for feedback.
export function applyAction(state, unit, action, rng) {
  unit.x = action.moveTo.x; unit.y = action.moveTo.y;
  unit.drawX = unit.x; unit.drawY = unit.y;
  if (action.kind === 'attack') {
    const foe = unitById(state, action.targetId);
    if (foe?.alive) return resolveAttack(state, unit, foe, rng);
  } else if (action.kind === 'ability') {
    const target = action.tile ?? unitById(state, action.targetId);
    if (target) return resolveAbility(state, unit, target, rng);
  }
  state.log.push(`${unit.name} holds position.`);
  return [];
}
