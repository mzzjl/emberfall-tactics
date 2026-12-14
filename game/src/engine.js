// Emberfall Tactics — rules engine: movement, combat maths, enemy AI.
// No drawing here; main.js owns state, render.js owns pixels.
"use strict";

function makeUnit(kind, side, x, y, id) {
  const base = CLASSES[kind];
  return {
    id, kind, side, x, y,
    name: base.title,
    hp: base.hp, maxHp: base.hp,
    move: base.move, range: base.range, atk: base.atk, def: base.def,
    speed: base.speed, stunned: false, acted: false, moved: false,
    abilityReady: true, flash: 0,
  };
}

function terrainAt(state, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[state.map.grid[y][x]];
}

function unitAt(state, x, y) {
  return state.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/** Dijkstra over terrain costs; returns a Map "x,y" -> cost within move. */
function reachableTiles(state, unit) {
  const costs = new Map();
  const queue = [[unit.x, unit.y, 0]];
  costs.set(unit.x + "," + unit.y, 0);
  while (queue.length) {
    queue.sort((a, b) => a[2] - b[2]);
    const [x, y, cost] = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      const terrain = terrainAt(state, nx, ny);
      if (!terrain || terrain.cost === Infinity) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const next = cost + terrain.cost;
      if (next > unit.move) continue;
      const key = nx + "," + ny;
      if (costs.has(key) && costs.get(key) <= next) continue;
      costs.set(key, next);
      queue.push([nx, ny, next]);
    }
  }
  // Cannot end on another unit's tile.
  for (const key of [...costs.keys()]) {
    const [x, y] = key.split(",").map(Number);
    const occupant = unitAt(state, x, y);
    if (occupant && occupant !== unit) costs.delete(key);
  }
  return costs;
}

function effectiveRange(state, unit) {
  const terrain = terrainAt(state, unit.x, unit.y);
  return unit.range + (terrain && terrain.rangeBonus ? terrain.rangeBonus : 0);
}

/** Tiles the unit could attack from where it stands (or a given tile). */
function attackTiles(state, unit, fromX = unit.x, fromY = unit.y, rangeBonus = 0) {
  const terrain = terrainAt(state, fromX, fromY);
  const range = unit.range + rangeBonus +
    (terrain && terrain.rangeBonus ? terrain.rangeBonus : 0);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const dist = Math.abs(x - fromX) + Math.abs(y - fromY);
      if (dist >= 1 && dist <= range) tiles.push([x, y]);
    }
  }
  return tiles;
}

/**
 * Combat preview: exactly what the panel shows before you commit.
 * Forest cover cuts hit chance; hills help the attacker; armour is flat.
 */
function combatPreview(state, attacker, defender, options = {}) {
  const defenderTerrain = terrainAt(state, defender.x, defender.y);
  const attackerTerrain = terrainAt(state, attacker.x, attacker.y);
  const cover = options.piercing ? 0 : (defenderTerrain ? defenderTerrain.cover : 0);
  const highGround = attackerTerrain && attackerTerrain.rangeBonus ? 10 : 0;
  const hitChance = Math.max(35, Math.min(100, 92 - cover + highGround));
  const armour = options.piercing ? 0 : defender.def;
  const damage = Math.max(1, attacker.atk - armour);
  const kills = damage >= defender.hp;
  let counter = null;
  if (!kills && manhattan(attacker, defender) <= effectiveRange(state, defender)) {
    const counterCover = terrainAt(state, attacker.x, attacker.y);
    counter = {
      damage: Math.max(1, defender.atk - attacker.def),
      hitChance: Math.max(35, Math.min(100,
        92 - (counterCover ? counterCover.cover : 0))),
    };
  }
  return { hitChance, damage, kills, cover, counter };
}

/** Resolve one attack; returns log lines. rng is injectable for tests. */
function resolveAttack(state, attacker, defender, options = {}, rng = Math.random) {
  const lines = [];
  const preview = combatPreview(state, attacker, defender, options);
  if (rng() * 100 < preview.hitChance) {
    defender.hp -= preview.damage;
    defender.flash = 1;
    lines.push(`${attacker.name} hits ${defender.name} for ${preview.damage}` +
      (preview.cover ? ` (cover cut the chance to ${preview.hitChance}%)` : "") + ".");
    if (options.stun && defender.hp > 0) {
      defender.stunned = true;
      lines.push(`${defender.name} is stunned and loses its next turn.`);
    }
    if (options.splash) {
      for (const other of state.units) {
        if (other.hp > 0 && other.side !== attacker.side && other !== defender &&
            manhattan(other, defender) === 1) {
          other.hp -= 6;
          other.flash = 1;
          lines.push(`Ember splash burns ${other.name} for 6.`);
        }
      }
    }
  } else {
    lines.push(`${attacker.name} misses ${defender.name} — ` +
      (preview.cover
        ? `the ${terrainAt(state, defender.x, defender.y).name.toLowerCase()} cover (${preview.hitChance}% to hit) did its work.`
        : `a ${preview.hitChance}% shot that went wide.`));
  }
  if (defender.hp <= 0) {
    lines.push(`${defender.name} falls.`);
  } else if (preview.counter && !options.noCounter) {
    if (rng() * 100 < preview.counter.hitChance) {
      attacker.hp -= preview.counter.damage;
      attacker.flash = 1;
      lines.push(`${defender.name} counters for ${preview.counter.damage}.`);
      if (attacker.hp <= 0) lines.push(`${attacker.name} falls to the counter.`);
    } else {
      lines.push(`${defender.name}'s counter misses.`);
    }
  }
  return lines;
}

/**
 * Enemy AI: pick the reachable tile + target pair with the best expected
 * damage, preferring kills and wounded wardens, and avoiding standing in
 * the open when a covered tile scores the same. Returns a plan, no mutation.
 */
function planEnemyTurn(state, unit) {
  const wardens = state.units.filter((u) => u.side === "warden" && u.hp > 0);
  if (!wardens.length) return null;
  const tiles = reachableTiles(state, unit);
  let best = null;
  for (const key of tiles.keys()) {
    const [x, y] = key.split(",").map(Number);
    const ghost = { ...unit, x, y };
    for (const target of wardens) {
      if (manhattan(ghost, target) > effectiveRange(state, ghost)) continue;
      const preview = combatPreview(state, ghost, target);
      const expected = preview.damage * preview.hitChance / 100;
      const killBonus = preview.kills ? 30 : 0;
      const woundedBonus = (1 - target.hp / target.maxHp) * 4;
      const cover = terrainAt(state, x, y).cover / 25;
      const score = expected + killBonus + woundedBonus + cover;
      if (!best || score > best.score) best = { x, y, target, score };
    }
  }
  if (best) return best;
  // No shot: advance toward the nearest warden, ending as close as possible.
  let advance = null;
  for (const key of tiles.keys()) {
    const [x, y] = key.split(",").map(Number);
    const nearest = Math.min(...wardens.map((w) => Math.abs(w.x - x) + Math.abs(w.y - y)));
    const cover = terrainAt(state, x, y).cover / 50;
    const score = -nearest + cover;
    if (!advance || score > advance.score) advance = { x, y, target: null, score };
  }
  return advance;
}

/** Turn order strip: everyone alive, fastest first, wardens win ties. */
function turnOrder(state) {
  return state.units
    .filter((u) => u.hp > 0)
    .slice()
    .sort((a, b) => b.speed - a.speed || (a.side === b.side ? a.id - b.id : a.side === "warden" ? -1 : 1));
}
