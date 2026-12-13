// combat.js — pure combat math and resolution. No DOM: the node simulation
// imports this exact code, so what the preview promises is what happens.
import { clamp, manhattan } from './config.js';
import { coverBonus, defenseBonus, hitBonusFrom, rangeBonusFrom, terrainAt } from './terrain.js';
import { livingUnits, unitAt, checkBattleEnd } from './maps.js';
import { effectiveAtk, effectiveHit } from './units.js';
import { canAttackFrom } from './pathfind.js';

// Flanking: an ally of the attacker stands on the tile opposite the attacker.
export function flankBonus(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const dx = Math.sign(defender.x - fromX), dy = Math.sign(defender.y - fromY);
  if (Math.abs(defender.x - fromX) + Math.abs(defender.y - fromY) !== 1) return { hit: 0, dmg: 0, flanking: false };
  const opposite = unitAt(state, defender.x + dx, defender.y + dy);
  const flanking = !!opposite && opposite.team === attacker.team && opposite.id !== attacker.id;
  return flanking ? { hit: 15, dmg: 2, flanking: true } : { hit: 0, dmg: 0, flanking: false };
}

export function effectiveRangeMax(state, unit, fromX = unit.x, fromY = unit.y) {
  const probe = { ...unit, x: fromX, y: fromY };
  return unit.rangeMax + rangeBonusFrom(state, probe);
}

// The full pre-confirmation preview: hit %, damage band, crit %, every
// modifier spelled out, and a plain-language "why it might miss" line.
export function damagePreview(state, attacker, defender, opts = {}) {
  const fromX = opts.fromX ?? attacker.x, fromY = opts.fromY ?? attacker.y;
  const probe = { ...attacker, x: fromX, y: fromY };
  const mods = [];
  let hit = effectiveHit(attacker);
  const hillHit = hitBonusFrom(state, probe);
  if (hillHit) { hit += hillHit; mods.push(`Hill high ground +${hillHit} hit`); }
  if (attacker.rallied > 0) mods.push('Rallied +10 hit, +2 atk');
  const cover = coverBonus(state, defender.x, defender.y);
  if (cover) { hit -= cover; mods.push(`${terrainAt(state, defender.x, defender.y).name} cover −${cover} hit`); }
  const flank = flankBonus(state, attacker, defender, fromX, fromY);
  if (flank.flanking) { hit += flank.hit; mods.push(`Flanking +${flank.hit} hit, +${flank.dmg} dmg`); }
  if (opts.bonusHit) { hit += opts.bonusHit; mods.push(`Ability +${opts.bonusHit} hit`); }
  hit = clamp(hit, 5, 99);
  const defTotal = defender.def + defenseBonus(state, defender.x, defender.y);
  const terrDef = defenseBonus(state, defender.x, defender.y);
  if (terrDef) mods.push(`${terrainAt(state, defender.x, defender.y).name} +${terrDef} def`);
  const base = Math.max(1, Math.round((effectiveAtk(attacker) + flank.dmg + (opts.bonusDmg ?? 0)) * (opts.dmgScale ?? 1)) - defTotal);
  const counter = !opts.noCounter && defender.alive &&
    canAttackFrom(state, defender, { ...attacker, x: fromX, y: fromY }, defender.x, defender.y, effectiveRangeMax(state, defender));
  const missReason = cover >= 20 ? `Forest cover −${cover} is the main risk`
    : cover > 0 ? `Fort walls −${cover} hit`
    : hit >= 90 ? 'A near-certain shot' : 'Plain bad luck is the main risk';
  return {
    hit, crit: attacker.crit, dmgMin: Math.max(1, base - 1), dmgMax: base + 1,
    expected: (hit / 100) * base * (1 + attacker.crit / 200),
    mods, flanking: flank.flanking, counter, missReason,
    lethal: base + 1 >= defender.hp,
  };
}

function dealDamage(state, source, target, amount, events, kind = 'hit') {
  target.hp -= amount;
  target.flash = 1; target.shake = 1;
  if (source) { source.damageDealt += amount; }
  if (source?.team === 'hero') state.stats.heroDamage += amount; else state.stats.enemyDamage += amount;
  events.push({ type: kind, unitId: target.id, x: target.x, y: target.y, amount });
  if (target.hp <= 0 && target.alive) {
    target.hp = 0; target.alive = false; target.fade = 1;
    if (source) source.kills += 1;
    events.push({ type: 'death', unitId: target.id, x: target.x, y: target.y, name: target.name });
    state.log.push(`${target.name} falls!`);
  }
}

// Resolve one attack (and a counterattack when the defender can reach back).
export function resolveAttack(state, attacker, defender, rng, opts = {}) {
  const events = [];
  const preview = damagePreview(state, attacker, defender, opts);
  const cover = coverBonus(state, defender.x, defender.y);
  if (rng.chance(preview.hit)) {
    const crit = rng.chance(preview.crit);
    let dmg = rng.range(preview.dmgMin, preview.dmgMax);
    if (crit) dmg = Math.round(dmg * 1.5);
    dealDamage(state, attacker, defender, dmg, events, crit ? 'crit' : 'hit');
    state.log.push(`${attacker.name} hits ${defender.name} for ${dmg}${crit ? ' CRIT!' : ''}`);
  } else {
    const why = cover >= 20 ? 'forest cover!' : cover > 0 ? 'fort walls!' : 'dodged!';
    events.push({ type: 'miss', unitId: defender.id, x: defender.x, y: defender.y, why });
    state.log.push(`${attacker.name} misses ${defender.name} — ${why}`);
  }
  if (defender.alive && preview.counter && attacker.alive && !opts.noCounter) {
    const back = damagePreview(state, defender, attacker, { noCounter: true, dmgScale: 0.7 });
    if (rng.chance(back.hit)) {
      const dmg = rng.range(back.dmgMin, back.dmgMax);
      dealDamage(state, defender, attacker, dmg, events, 'counter');
      state.log.push(`${defender.name} counters for ${dmg}`);
    } else {
      events.push({ type: 'miss', unitId: attacker.id, x: attacker.x, y: attacker.y, why: 'counter dodged!' });
      state.log.push(`${defender.name}'s counter misses`);
    }
  }
  checkBattleEnd(state);
  return events;
}

export function healUnit(state, healer, target, amount) {
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  target.burn = 0; target.slow = 0;
  if (healer) healer.healed += healed;
  state.log.push(`${healer ? healer.name : 'The fort'} mends ${target.name} +${healed}`);
  return [{ type: 'heal', unitId: target.id, x: target.x, y: target.y, amount: healed }];
}

// Ability resolution shared by player, AI and simulation.
// target: a unit (mend/hex/backstab) or a tile {x,y} (volley/nova); cleave/rally ignore it.
export function resolveAbility(state, unit, target, rng) {
  const events = [];
  unit.cd = unit.cooldownMax;
  const foes = livingUnits(state, unit.team === 'hero' ? 'enemy' : 'hero');
  if (unit.ability === 'cleave') {
    for (const foe of foes.filter((f) => manhattan(f, unit) === 1)) {
      events.push(...resolveAttack(state, unit, foe, rng, { dmgScale: 0.8, noCounter: true }));
    }
    state.log.push(`${unit.name} cleaves the ring around them!`);
  } else if (unit.ability === 'volley' || unit.ability === 'nova') {
    const scale = unit.ability === 'volley' ? 0.65 : 0.85;
    for (const foe of foes.filter((f) => Math.abs(f.x - target.x) <= 1 && Math.abs(f.y - target.y) <= 1)) {
      const before = foe.hp;
      events.push(...resolveAttack(state, unit, foe, rng, { dmgScale: scale, noCounter: true, bonusHit: 5 }));
      if (unit.ability === 'nova' && foe.alive && foe.hp < before) foe.burn = 2;
    }
    events.push({ type: unit.ability, x: target.x, y: target.y });
    state.log.push(unit.ability === 'nova' ? `${unit.name} unleashes Ember Nova!` : `${unit.name} calls a volley!`);
  } else if (unit.ability === 'mend') {
    events.push(...healUnit(state, unit, target, 12));
  } else if (unit.ability === 'hex') {
    target.slow = 2;
    events.push({ type: 'hex', unitId: target.id, x: target.x, y: target.y });
    state.log.push(`${unit.name} hexes ${target.name} — slowed!`);
  } else if (unit.ability === 'backstab') {
    events.push(...resolveAttack(state, unit, target, rng, { bonusDmg: 5, bonusHit: 10 }));
  } else if (unit.ability === 'rally') {
    for (const ally of livingUnits(state, unit.team)) {
      if (manhattan(ally, unit) <= 3) ally.rallied = 2;
    }
    events.push({ type: 'rally', x: unit.x, y: unit.y });
    state.log.push(`${unit.name} rallies the Ashen Host!`);
  }
  checkBattleEnd(state);
  return events;
}

// Start-of-round upkeep: burn ticks, fort healing, cooldowns and statuses.
export function roundUpkeep(state) {
  const events = [];
  for (const u of livingUnits(state)) {
    if (u.burn > 0) { u.burn -= 1; dealDamage(state, null, u, 3, events, 'burn'); state.log.push(`${u.name} burns for 3`); }
    if (!u.alive) continue;
    const terr = terrainAt(state, u.x, u.y);
    if (terr.heals && u.hp < u.maxHp) events.push(...healUnit(state, null, u, terr.heals));
    if (u.cd > 0) u.cd -= 1;
    if (u.slow > 0) u.slow -= 1;
    if (u.rallied > 0) u.rallied -= 1;
  }
  checkBattleEnd(state);
  return events;
}
