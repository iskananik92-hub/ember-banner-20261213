# Ember Banner

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/iskananik92-hub/ember-banner-20261213/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/iskananik92-hub/ember-banner-20261213/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A small mercenary company holds a burning border valley against the Ashen Host
across three linked maps. Five heroes — Knight, Archer, Mage, Cleric and Rogue —
fight on a 13×9 grid where terrain, flanking and ability combinations decide
every battle. Surviving heroes level up between maps; the finale is a boss
fight against the Ash Warlord beneath his banner.

## How to play

Open `game/index.html` in a desktop browser — it plays fully offline, no
network requests, no build step.

- **Turn order** runs by speed; the ribbon at the top shows the next 8
  activations. Each activation: move (blue tiles, path preview shows cost),
  then attack, use an ability, or wait — or act first and stay put.
- **Damage preview before you commit:** click an enemy to see hit %, damage
  range, crit %, every terrain/flank modifier, counterattack warning, and a
  plain-language "why it might miss" line. Click again (or the Attack button)
  to strike. Misses announce their reason on the field.
- **Terrain matters:** forest gives cover (−20 hit taken, +1 def, cost 2),
  hills give ranged units +1 range and +10 hit, ruins block line of sight,
  rivers are impassable except at the ford, forts heal 4/round with +2 def.
- **Flanking:** attack with an ally on the opposite side of the enemy for
  +15 hit and +2 damage.
- **Abilities** (cooldowns): Knight Cleave, Archer Volley (3×3), Mage Ember
  Nova (3×3 + burn), Cleric Mend (heal + cleanse), Rogue Backstab (bonus
  damage, then move again). Enemies answer with sweeps, ash volleys, slowing
  hexes and the Warlord's rally aura.
- **Campaign:** win a map to unlock the next; surviving heroes keep +4 max HP
  (and +1 attack before the finale). Victory/defeat screens report rounds,
  heroes standing, enemies defeated and the MVP.

## Controls

- Mouse: hover for terrain/unit info, click a blue tile to move, click a foe
  to preview, click again to attack. Buttons for ability, wait, undo move.
- Keyboard: WASD/arrows move the cursor, Enter confirms, Esc cancels,
  Tab cycles heroes, Space waits, E ends activation, M mutes the synth SFX.

## Source layout

One clear job per file under `game/src/`: `config` (geometry/palette),
`random` (seeded RNG), `terrain` (tile rules), `units` (class tables),
`maps` (three campaign maps), `pathfind` (movement + line of sight),
`combat` (pure preview/resolution math, no DOM), `ai` (target scoring shared
by enemies and the balance simulation), `render` (all canvas painting),
`audio` (WebAudio synth), `shots` (screenshot states), `main` (turn engine,
input, HUD). Balance was tuned with 200 AI-vs-AI simulated battles per map
using the same combat/AI code the game runs.
