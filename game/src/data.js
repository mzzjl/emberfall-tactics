// Emberfall Tactics — unit classes, terrain and the two maps.
// Everything the balance hangs on lives here, so the engine stays rules-only.
"use strict";

const TILE = 64;
const COLS = 11;
const ROWS = 8;
const BOARD_X = 28;
const BOARD_Y = 86;

// Terrain: . plain, F forest (cover, slow), H hill (range +1, slow),
// W water (impassable), S ember shrine (heals the unit standing on it).
const TERRAIN = {
  ".": { name: "Ashen plain", cost: 1, cover: 0 },
  F: { name: "Emberwood", cost: 2, cover: 25 },
  H: { name: "Cinder hill", cost: 2, cover: 10, rangeBonus: 1 },
  W: { name: "Blackwater", cost: Infinity, cover: 0 },
  S: { name: "Ember shrine", cost: 1, cover: 0, heal: 6 },
};

const CLASSES = {
  knight: {
    title: "Knight", hp: 34, move: 4, range: 1, atk: 11, def: 4, speed: 6,
    color: "#d8dee9", accent: "#5ea8ff", glyph: "K",
    ability: "Shield Bash", abilityText: "Strike and stun: the target loses its next turn.",
    blurb: "A wall with a sword. Holds the shrine road.",
  },
  archer: {
    title: "Archer", hp: 22, move: 5, range: 3, atk: 9, def: 1, speed: 9,
    color: "#b7e3a8", accent: "#3ddc97", glyph: "A",
    ability: "Piercing Shot", abilityText: "Ignores cover and armour; range +1.",
    blurb: "Kills from the treeline, folds up close.",
  },
  mage: {
    title: "Pyromancer", hp: 20, move: 4, range: 2, atk: 12, def: 0, speed: 7,
    color: "#ffc4a3", accent: "#ff7a45", glyph: "M",
    ability: "Ember Burst", abilityText: "Splashes 6 fire damage onto every enemy beside the target.",
    blurb: "The ember answers her. Briefly, and loudly.",
  },
  cleric: {
    title: "Cleric", hp: 24, move: 4, range: 2, atk: 6, def: 2, speed: 8,
    color: "#fff3c4", accent: "#ffd166", glyph: "C",
    ability: "Mend", abilityText: "Heal an ally in range for 14 instead of attacking.",
    blurb: "Keeps the wardens standing one turn longer.",
  },
  goblin: {
    title: "Cinder Goblin", hp: 16, move: 5, range: 1, atk: 7, def: 0, speed: 10,
    color: "#9fd08a", accent: "#6aa84f", glyph: "g",
    blurb: "Fast, spiteful, flammable.",
  },
  orc: {
    title: "Ash Orc", hp: 28, move: 4, range: 1, atk: 10, def: 2, speed: 5,
    color: "#c9b18c", accent: "#a67c52", glyph: "o",
    blurb: "Comes straight at you. That is the whole plan.",
  },
  shaman: {
    title: "Smoke Shaman", hp: 18, move: 4, range: 2, atk: 9, def: 0, speed: 7,
    color: "#cdb4f0", accent: "#8e6cc8", glyph: "s",
    blurb: "Throws smoke that burns like fire.",
  },
  brute: {
    title: "Ember Brute", hp: 44, move: 3, range: 1, atk: 14, def: 3, speed: 4,
    color: "#f0a3a3", accent: "#c0392b", glyph: "B",
    blurb: "A siege engine that hates you personally.",
  },
};

const MAPS = [
  {
    name: "Map 1 — The Shrine Road",
    goal: "Defeat every raider. The shrine heals whoever stands on it.",
    grid: [
      "..F....F...",
      ".F..HH...F.",
      "....H..W...",
      ".FF...WW.F.",
      "..F.S....F.",
      "....FF.....",
      ".H....F..H.",
      "..F......F.",
    ],
    wardens: [
      ["knight", 1, 4], ["archer", 0, 2], ["mage", 1, 6], ["cleric", 0, 5],
    ],
    raiders: [
      ["goblin", 9, 1], ["goblin", 10, 4], ["orc", 8, 3],
      ["shaman", 10, 6], ["orc", 9, 6],
    ],
  },
  {
    name: "Map 2 — Blackwater Ford",
    goal: "The Brute has come for the ember. Bring it down.",
    grid: [
      "..F..W...F.",
      ".F...W..H..",
      "....HW.....",
      ".FF.WW..F..",
      "..F.SW.....",
      "....WW.FF..",
      ".H..W....H.",
      "..F.W...F..",
    ],
    wardens: [
      ["knight", 2, 4], ["archer", 0, 2], ["mage", 1, 6], ["cleric", 0, 5],
    ],
    raiders: [
      ["goblin", 9, 1], ["orc", 8, 3], ["shaman", 10, 2],
      ["brute", 9, 5], ["goblin", 10, 7], ["orc", 8, 6],
    ],
  },
];
