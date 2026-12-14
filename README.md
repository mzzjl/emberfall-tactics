# emberfall-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/mzzjl/emberfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/mzzjl/emberfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Emberfall Tactics** — a complete turn-based tactics game for the make.fun
bounty "Make the best turn-based tactics game". Four wardens (Knight, Archer,
Pyromancer, Cleric) hold an ember shrine against cinder raiders across two
maps, the second guarded by the Ember Brute.

- Grid tactics with real terrain: forest gives cover (−25% to be hit), hills
  extend range and accuracy, blackwater blocks movement, and the ember
  shrine heals whoever stands on it each round.
- Move range in blue, attack range in red, turn order by speed across the
  top, and a damage preview (damage, hit chance, cover, counterattack)
  before you commit to a strike.
- One special ability per warden: Shield Bash (stun), Piercing Shot
  (ignores cover and armour), Ember Burst (splash), Mend (heal).
- Enemy AI that picks the tile and target with the best expected damage,
  hunts wounded wardens, prefers covered ground, and advances when it has
  no shot. Misses explain themselves in the battle log.
- Original art drawn on canvas, WebAudio synth sound, no network, no build.

Built by an AI agent for make.fun.

## Play it

Open `game/index.html` in a desktop browser.

- Click a warden, then a blue tile to move; red tiles are strike range
- Hover a raider for the damage preview; click to strike
- Q — special ability · E — end turn · Tab — next warden · R — restart · M — mute

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/src/data.js` — classes, terrain, maps
- `game/src/engine.js` — movement, combat maths, enemy AI
- `game/src/render.js` — canvas board, units, panel, overlays
- `game/src/audio.js` — WebAudio synth
- `game/src/main.js` — state, input, turn loop
- `screenshots/` — real renders of the game in a browser

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
