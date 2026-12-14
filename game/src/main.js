// Emberfall Tactics — game state, input and the turn loop.
// Player phase: select a warden, move (blue), strike (red), or spend its
// special ability. Enemy phase: each raider plans with planEnemyTurn and
// acts in speed order, one beat at a time so the player can follow it.
"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const state = {
  screen: "title",
  mapIndex: 0,
  map: MAPS[0],
  units: [],
  round: 1,
  totalRounds: 0,
  phase: "player",
  selected: null,
  hover: null,
  hoverUnit: null,
  reachable: new Map(),
  attackable: [],
  attackRange: [],
  preview: null,
  abilityArmed: false,
  log: [],
  time: 0,
  busy: false,
};

function log(line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.shift();
}

function loadMap(index) {
  state.mapIndex = index;
  state.map = MAPS[index];
  state.units = [];
  let id = 1;
  for (const [kind, x, y] of state.map.wardens) {
    state.units.push(makeUnit(kind, "warden", x, y, id++));
  }
  for (const [kind, x, y] of state.map.raiders) {
    state.units.push(makeUnit(kind, "raider", x, y, id++));
  }
  state.round = 1;
  state.phase = "player";
  state.selected = null;
  state.preview = null;
  state.abilityArmed = false;
  state.busy = false;
  state.log = [];
  log(`${state.map.name}. ${state.map.goal}`);
}

function refreshSelection() {
  const unit = state.selected;
  state.preview = null;
  if (!unit || unit.hp <= 0 || unit.acted) {
    state.reachable = new Map();
    state.attackable = [];
    state.attackRange = [];
    return;
  }
  state.reachable = unit.moved ? new Map() : reachableTiles(state, unit);
  const bonus = state.abilityArmed && unit.kind === "archer" ? 1 : 0;
  state.attackRange = attackTiles(state, unit, unit.x, unit.y, bonus);
  state.attackable = state.attackRange
    .filter(([x, y]) => {
      const target = unitAt(state, x, y);
      if (!target) return false;
      if (state.abilityArmed && unit.kind === "cleric") return target.side === "warden" && target.hp < target.maxHp;
      return target.side === "raider";
    });
}

function select(unit) {
  state.selected = unit;
  state.abilityArmed = false;
  refreshSelection();
  if (unit) Sound.select();
}

function checkEnd() {
  const wardens = state.units.filter((u) => u.side === "warden" && u.hp > 0);
  const raiders = state.units.filter((u) => u.side === "raider" && u.hp > 0);
  if (!raiders.length) {
    state.totalRounds += state.round;
    if (state.mapIndex + 1 < MAPS.length) {
      log(`Map cleared in ${state.round} rounds. The road darkens ahead…`);
      Sound.win();
      loadMap(state.mapIndex + 1);
      return true;
    }
    state.screen = "won";
    Sound.win();
    return true;
  }
  if (!wardens.length) {
    state.screen = "lost";
    Sound.lose();
    return true;
  }
  return false;
}

function afterAction(unit) {
  unit.acted = true;
  state.abilityArmed = false;
  state.preview = null;
  if (checkEnd()) return;
  const next = state.units.find(
    (u) => u.side === "warden" && u.hp > 0 && !u.acted);
  select(next || null);
  if (!next) log("All wardens have acted — End turn when ready (E).");
}

function strike(attacker, defender) {
  const options = {};
  if (state.abilityArmed && attacker.abilityReady) {
    if (attacker.kind === "knight") options.stun = true;
    if (attacker.kind === "archer") options.piercing = true;
    if (attacker.kind === "mage") options.splash = true;
    attacker.abilityReady = false;
    log(`${attacker.name} uses ${CLASSES[attacker.kind].ability}!`);
    if (attacker.kind === "mage") Sound.fire();
  }
  const before = defender.hp;
  const lines = resolveAttack(state, attacker, defender, options);
  lines.forEach(log);
  if (defender.hp < before) Sound.hit(); else Sound.miss();
  if (defender.hp <= 0 || attacker.hp <= 0) Sound.fall();
  afterAction(attacker);
}

function mend(cleric, ally) {
  cleric.abilityReady = false;
  const healed = Math.min(14, ally.maxHp - ally.hp);
  ally.hp += healed;
  log(`${cleric.name} mends ${ally.name} for ${healed} HP.`);
  Sound.heal();
  afterAction(cleric);
}

function moveSelected(x, y) {
  const unit = state.selected;
  unit.x = x;
  unit.y = y;
  unit.moved = true;
  Sound.step();
  const terrain = terrainAt(state, x, y);
  log(`${unit.name} moves to the ${terrain.name.toLowerCase()}.`);
  refreshSelection();
}

function endPlayerTurn() {
  if (state.phase !== "player" || state.busy || state.screen !== "play") return;
  state.phase = "enemy";
  state.selected = null;
  state.preview = null;
  state.reachable = new Map();
  state.attackable = [];
  log("Raiders move…");
  runEnemyPhase();
}

function runEnemyPhase() {
  state.busy = true;
  const queue = turnOrder(state).filter((u) => u.side === "raider");
  let index = 0;
  const step = () => {
    if (state.screen !== "play") { state.busy = false; return; }
    if (index >= queue.length) {
      state.busy = false;
      startPlayerTurn();
      return;
    }
    const unit = queue[index++];
    if (unit.hp <= 0) { step(); return; }
    if (unit.stunned) {
      unit.stunned = false;
      log(`${unit.name} is stunned and loses its turn.`);
      setTimeout(step, 420);
      return;
    }
    const plan = planEnemyTurn(state, unit);
    if (plan) {
      unit.x = plan.x;
      unit.y = plan.y;
      if (plan.target && plan.target.hp > 0) {
        const before = plan.target.hp;
        resolveAttack(state, unit, plan.target).forEach(log);
        if (plan.target.hp < before) Sound.hit(); else Sound.miss();
        if (plan.target.hp <= 0 || unit.hp <= 0) Sound.fall();
      }
    }
    if (checkEnd()) { state.busy = false; return; }
    setTimeout(step, 560);
  };
  setTimeout(step, 420);
}

function startPlayerTurn() {
  state.round++;
  state.phase = "player";
  for (const unit of state.units) {
    if (unit.hp <= 0) continue;
    unit.acted = false;
    unit.moved = false;
    const terrain = terrainAt(state, unit.x, unit.y);
    if (terrain && terrain.heal && unit.hp < unit.maxHp) {
      const healed = Math.min(terrain.heal, unit.maxHp - unit.hp);
      unit.hp += healed;
      log(`The ember shrine restores ${unit.name} for ${healed} HP.`);
    }
  }
  log(`Round ${state.round}. Wardens to act.`);
  Sound.turn();
  select(state.units.find((u) => u.side === "warden" && u.hp > 0) || null);
}

function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

canvas.addEventListener("mousemove", (event) => {
  const tile = tileFromEvent(event);
  state.hover = tile;
  state.hoverUnit = tile ? unitAt(state, tile.x, tile.y) : null;
  state.preview = null;
  const unit = state.selected;
  if (unit && !unit.acted && state.hoverUnit && state.hoverUnit.side === "raider" &&
      state.attackable.some(([x, y]) => x === tile.x && y === tile.y)) {
    const options = {};
    if (state.abilityArmed && unit.kind === "archer") options.piercing = true;
    state.preview = {
      attacker: unit, defender: state.hoverUnit,
      ...combatPreview(state, unit, state.hoverUnit, options),
    };
  }
});

canvas.addEventListener("click", (event) => {
  if (state.screen === "title") {
    state.screen = "play";
    loadMap(0);
    select(state.units[0]);
    return;
  }
  if (state.screen === "won") {
    state.totalRounds = 0;
    state.screen = "play";
    loadMap(0);
    select(state.units[0]);
    return;
  }
  if (state.screen === "lost") {
    state.screen = "play";
    loadMap(state.mapIndex);
    select(state.units[0]);
    return;
  }
  if (state.phase !== "player" || state.busy) return;
  const tile = tileFromEvent(event);
  if (!tile) return;
  const clicked = unitAt(state, tile.x, tile.y);
  const unit = state.selected;

  if (unit && !unit.acted && clicked) {
    const inRange = state.attackable.some(([x, y]) => x === tile.x && y === tile.y);
    if (inRange && clicked.side === "raider") { strike(unit, clicked); return; }
    if (inRange && state.abilityArmed && unit.kind === "cleric") { mend(unit, clicked); return; }
  }
  if (clicked && clicked.side === "warden") {
    if (clicked.acted) log(`${clicked.name} has already acted this round.`);
    select(clicked);
    return;
  }
  if (unit && !unit.acted && !unit.moved &&
      state.reachable.has(tile.x + "," + tile.y) && !clicked) {
    moveSelected(tile.x, tile.y);
    return;
  }
  if (clicked && clicked.side === "raider") {
    log(`${clicked.name}: ${clicked.hp}/${clicked.maxHp} HP. Move a warden into range to strike.`);
  }
});

function armAbility() {
  const unit = state.selected;
  if (!unit || unit.acted || state.phase !== "player") return;
  if (!CLASSES[unit.kind].ability) return;
  if (!unit.abilityReady) {
    log(`${unit.name}'s ${CLASSES[unit.kind].ability} is already spent this map.`);
    return;
  }
  state.abilityArmed = !state.abilityArmed;
  log(state.abilityArmed
    ? `${CLASSES[unit.kind].ability} armed: ${CLASSES[unit.kind].abilityText}`
    : "Ability disarmed.");
  refreshSelection();
}

document.getElementById("endTurn").addEventListener("click", endPlayerTurn);
document.getElementById("ability").addEventListener("click", armAbility);
document.getElementById("restart").addEventListener("click", () => {
  state.screen = "play";
  loadMap(state.mapIndex);
  select(state.units[0]);
});
const muteButton = document.getElementById("mute");
muteButton.addEventListener("click", () => {
  muteButton.textContent = Sound.toggle() ? "Sound: off (M)" : "Sound: on (M)";
});

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === "e") endPlayerTurn();
  if (key === "q") armAbility();
  if (key === "r") {
    state.screen = "play";
    loadMap(state.mapIndex);
    select(state.units[0]);
  }
  if (key === "m") muteButton.click();
  if (key === "escape") {
    state.abilityArmed = false;
    state.preview = null;
    refreshSelection();
  }
  if (key === "tab") {
    event.preventDefault();
    const ready = state.units.filter(
      (u) => u.side === "warden" && u.hp > 0 && !u.acted);
    if (ready.length) {
      const at = ready.indexOf(state.selected);
      select(ready[(at + 1) % ready.length]);
    }
  }
});

// Screenshot / demo scenes: #shot=battle, #shot=preview, #shot=map2.
// These set up real game states through the same code paths a player uses.
function setupShot(name) {
  state.screen = "play";
  if (name === "map2") {
    loadMap(1);
    const [knight, archer, mage, cleric] = state.units;
    knight.x = 4; knight.y = 4;
    archer.x = 3; archer.y = 2;
    mage.x = 3; mage.y = 6;
    cleric.x = 2; cleric.y = 5;
    state.round = 3;
    log("The Brute lumbers through the ford. Focus it down.");
    select(mage);
    return;
  }
  loadMap(0);
  const [knight, archer, mage, cleric] = state.units;
  knight.x = 4; knight.y = 4; // on the shrine
  archer.x = 4; archer.y = 2; // on the hill
  mage.x = 3; mage.y = 5;
  cleric.x = 2; cleric.y = 4;
  const orc = state.units.find((u) => u.kind === "orc");
  orc.x = 6; orc.y = 4; orc.hp = 19;
  const goblin = state.units.find((u) => u.kind === "goblin");
  goblin.x = 6; goblin.y = 2; goblin.hp = 11;
  state.round = 2;
  if (name === "preview") {
    select(archer);
    state.hover = { x: goblin.x, y: goblin.y };
    state.hoverUnit = goblin;
    state.preview = {
      attacker: archer, defender: goblin,
      ...combatPreview(state, archer, goblin),
    };
    log("Archer on the hill: range 4, +10% to hit. The goblin has no cover.");
  } else {
    select(knight);
    log("Knight holds the shrine. Blue: move. Red: strike. Forest is cover.");
  }
}

loadMap(0);
const shot = new URLSearchParams(location.hash.slice(1)).get("shot");
if (shot) setupShot(shot);

function frame(now) {
  state.time = now;
  for (const unit of state.units) {
    if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - 0.04);
  }
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
