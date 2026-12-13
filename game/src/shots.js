// shots.js — deterministic mid-battle states for the four store screenshots.
// Each setup arranges a real battle (same state the game plays with) so the
// captures show grid, move/range overlays, turn order and damage preview.
import { tileCenter } from './config.js';

function place(state, cls, x, y, hp = null, team = null) {
  const unit = state.units.find((u) => u.cls === cls && u.alive && (!team || u.team === team) && !u._placed);
  if (!unit) return null;
  unit._placed = true;
  unit.x = x; unit.y = y; unit.drawX = x; unit.drawY = y;
  if (hp !== null) unit.hp = hp;
  return unit;
}
function floater(x, y, str, color, size = 26, dy = -58) {
  const { px, py } = tileCenter(x, y);
  return { x: px, y: py + dy, str, color, size, life: 1, frozen: true };
}
function emberBurst(cx, cy, n = 46) {
  const { px, py } = tileCenter(cx, cy);
  const particles = [];
  for (let i = 0; i < n; i++) {
    const angle = (i / n) * Math.PI * 2;
    const dist = 24 + ((i * 37) % 86);
    particles.push({
      x: px + Math.cos(angle) * dist, y: py + Math.sin(angle) * dist * 0.8 - (i % 5) * 7,
      r: 2.4 + (i % 4), life: 0.95,
      color: ['#ffb347', '#ff7b33', '#ffd166', '#ff5147'][i % 4], frozen: true,
    });
  }
  return particles;
}

// Returns { mapIndex, screen, activeCls, mode, targetCls, showMove,
//           abilityAreaCenter, floaters, particles, log } for main.js to apply.
export function shotSetup(name) {
  if (name === 'battle') return {
    mapIndex: 0, screen: 'battle', activeCls: 'archer', mode: 'act', targetCls: 'brute',
    showMove: true, floaters: [floater(9, 5, 'MISS — forest cover!', '#ffe9a3', 23)],
    particles: [],
    log: ['Wren takes the bridge road.', 'Ash Brute counters for 4', 'Maren mends Ser Bram +9', 'Fenn flanks the Hexer!'],
    mutate(state) {
      place(state, 'knight', 6, 4, 29); place(state, 'archer', 6, 3, 23);
      place(state, 'mage', 4, 6, 18); place(state, 'cleric', 3, 4, 25);
      place(state, 'rogue', 6, 5, 20);
      place(state, 'brute', 9, 3, 19); place(state, 'brute', 9, 5, 26);
      place(state, 'hexer', 10, 4, 22); place(state, 'cultArcher', 11, 2, 22);
      place(state, 'cultArcher', 11, 6, 15); place(state, 'brute', 10, 1, 32);
      place(state, 'cultArcher', 12, 4, 22); place(state, 'brute', 10, 6, 32);
      state.round = 4;
    },
  };
  if (name === 'nova') return {
    mapIndex: 1, screen: 'battle', activeCls: 'mage', mode: 'ability', targetCls: null,
    showMove: false, abilityAreaCenter: { x: 8, y: 4 },
    floaters: [floater(8, 3, '-11', '#ffb347', 30), floater(9, 4, 'BURNING!', '#ff7b33', 22, -52),
      floater(8, 5, '-8', '#ffb347', 28)],
    particles: emberBurst(8, 4),
    log: ['Odessa unleashes Ember Nova!', 'Ash Brute burns for 3', 'Hexer is slowed by ash', 'Ser Bram holds the ruins'],
    mutate(state) {
      place(state, 'knight', 5, 4, 31); place(state, 'archer', 4, 2, 23);
      place(state, 'mage', 6, 4, 21); place(state, 'cleric', 4, 5, 25);
      place(state, 'rogue', 6, 6, 24);
      const b1 = place(state, 'brute', 8, 3, 14); if (b1) b1.burn = 2;
      const hx = place(state, 'hexer', 9, 4, 11); if (hx) hx.burn = 2;
      place(state, 'cultArcher', 8, 5, 9); place(state, 'brute', 10, 5, 32);
      place(state, 'cultArcher', 12, 1, 22); place(state, 'hexer', 11, 6, 22);
      place(state, 'brute', 9, 7, 32); place(state, 'cultArcher', 12, 7, 22);
      state.round = 5;
    },
  };
  if (name === 'warlord') return {
    mapIndex: 2, screen: 'battle', activeCls: 'knight', mode: 'act', targetCls: 'warlord',
    showMove: true, floaters: [floater(11, 4, 'RALLIED!', '#ffd166', 24, -86)],
    particles: emberBurst(11, 4, 22),
    log: ['Ash Warlord rallies the Host!', 'Wren hits Cult Archer for 8', 'Odessa burns the Brute', 'Fenn circles behind the banner'],
    mutate(state) {
      place(state, 'knight', 9, 4, 33); place(state, 'archer', 7, 2, 20);
      place(state, 'mage', 7, 6, 17); place(state, 'cleric', 6, 4, 25);
      place(state, 'rogue', 10, 5, 21);
      const boss = place(state, 'warlord', 10, 4, 38); if (boss) boss.rallied = 2;
      place(state, 'brute', 9, 3, 24); place(state, 'brute', 9, 5, 32);
      place(state, 'cultArcher', 12, 1, 22); place(state, 'cultArcher', 12, 7, 14);
      place(state, 'hexer', 10, 6, 22); place(state, 'brute', 8, 4, 18);
      state.round = 6;
    },
  };
  if (name === 'victory') return {
    mapIndex: 2, screen: 'end', activeCls: 'knight', mode: 'act', targetCls: null,
    showMove: false, floaters: [], particles: [],
    log: ['The Ash Warlord falls!', 'The banner still flies.'],
    mutate(state) {
      place(state, 'knight', 9, 4, 24); place(state, 'archer', 7, 2, 16);
      place(state, 'mage', 7, 6, 12); place(state, 'cleric', 6, 4, 25);
      place(state, 'rogue', 10, 5, 9);
      for (const u of state.units) {
        if (u.team === 'enemy') { u.alive = false; u.hp = 0; u.fade = 1; }
      }
      const knight = state.units.find((u) => u.cls === 'knight');
      knight.damageDealt = 64; knight.kills = 3;
      state.stats.heroDamage = 187;
      state.round = 9; state.over = 'victory';
    },
  };
  return null;
}
