/*
Registros de combate inventados para las pruebas
================================================

Las pruebas no usan registros reales (llevan los nombres de otros jugadores):
construyen las líneas con estas funciones, en el mismo formato que escribe
Forever (registro avanzado, versión 22).

  const log = newLog();
  log.zone(0, 33, "Mazmorra");
  log.cast(5, ME, SPELL.CORRUPTION, BOSS);
  ...
  log.events()   // ya leídos, como los da read.js
  log.text()     // el texto del archivo
*/

const { parseLine } = require("../../src/log/read");

const ME = { guid: "Player-1-0000000A", name: "Bruja-Reino-EU", flags: "0x511" };
const PET = { guid: "Pet-0-1-33-1-416-0100000001", name: "Diablillo", flags: "0x1111" };
const ALLY = { guid: "Player-1-0000000B", name: "Tanque-Reino-EU", flags: "0x512" };
const BOSS = { guid: "Creature-0-1-33-1-100-000000000A", name: "Jefe", flags: "0x10a48" };
const ADD = { guid: "Creature-0-1-33-1-101-000000000B", name: "Esbirro", flags: "0xa48" };
const NOBODY = { guid: "0000000000000000", name: "nil", flags: "0x80000000" };

const SPELL = {
  CORRUPTION: [6223, "Corrupción", "0x20"],
  AGONY: [1014, "Maldición de agonía", "0x20"],
  SHADOW_BOLT: [1088, "Descarga de las Sombras", "0x20"],
  DRAIN_LIFE: [699, "Drenar vida", "0x20"],
  LIFE_TAP: [1455, "Transfusión de vida", "0x20"],
  FIREBOLT: [7800, "Descarga de Fuego", "0x4"],
  WAND: [5019, "Disparar", "0x1"],
  IMMOLATE: [1094, "Inmolar", "0x4"],
  HIT: [9999, "Golpe", "0x1"],
};

const pad = (n, w = 2) => String(n).padStart(w, "0");

// Hora del registro a los t segundos desde las 22:00:00 del 24/11/2026.
function stamp(t) {
  const whole = Math.floor(t);
  const frac = Math.round((t - whole) * 10000);
  const h = 22 + Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = whole % 60;
  return `11/24/2026 ${h}:${pad(m)}:${pad(s)}.${pad(frac, 4)}`;
}

const quote = (v) => (v === "nil" ? "nil" : `"${v}"`);
const unitFields = (u) => [u.guid, quote(u.name), u.flags, "0x80000000"];
const spellFields = ([id, name, school]) => [id, quote(name), school];

// Bloque del registro avanzado (19 campos) para una unidad.
function advanced(u, { hp = 1000, maxHp = 1000, powerType = 0, power = 1000, maxPower = 1000, owner = NOBODY.guid } = {}) {
  return [u.guid, owner, hp, maxHp, 0, 0, 0, 0, 0, 0, powerType, power, maxPower, 0, 0, 0, 0, 0, 20];
}

function newLog() {
  const lines = [];
  const add = (t, fields) => lines.push(`${stamp(t)}  ${fields.join(",")}`);
  const log = {
    zone: (t, id, name) => add(t, ["ZONE_CHANGE", id, quote(name), 1]),
    start: (t, id, name) => add(t, ["ENCOUNTER_START", id, quote(name), 1, 5, 33]),
    end: (t, id, name, success = true) => add(t, ["ENCOUNTER_END", id, quote(name), 1, 5, success ? 1 : 0, 1000]),
    castStart: (t, src, spell) => add(t, ["SPELL_CAST_START", ...unitFields(src), ...unitFields(NOBODY), ...spellFields(spell)]),
    cast: (t, src, spell, dst = NOBODY, adv = {}) =>
      add(t, ["SPELL_CAST_SUCCESS", ...unitFields(src), ...unitFields(dst), ...spellFields(spell), ...advanced(src, adv)]),
    failed: (t, src, spell, reason) => add(t, ["SPELL_CAST_FAILED", ...unitFields(src), ...unitFields(NOBODY), ...spellFields(spell), quote(reason)]),
    aura: (t, type, src, dst, spell) => add(t, [`SPELL_AURA_${type}`, ...unitFields(src), ...unitFields(dst), ...spellFields(spell), "DEBUFF"]),
    damage: (t, src, dst, spell, amount, adv = {}) =>
      add(t, ["SPELL_DAMAGE", ...unitFields(src), ...unitFields(dst), ...spellFields(spell), ...advanced(dst, adv),
        amount, amount, -1, 32, 0, 0, 0, "nil", "nil", "nil", "ST"]),
    swing: (t, src, dst, amount) =>
      add(t, ["SWING_DAMAGE", ...unitFields(src), ...unitFields(dst), ...advanced(src), amount, amount, -1, 1, 0, 0, 0, "nil", "nil", "nil"]),
    died: (t, u) => add(t, ["UNIT_DIED", ...unitFields(NOBODY), ...unitFields(u), 0]),
    raw: (t, text) => lines.push(`${stamp(t)}  ${text}`),
    text: () => lines.join("\n") + "\n",
    events: () => lines.map(parseLine).filter(Boolean),
  };
  return log;
}

module.exports = { newLog, stamp, ME, PET, ALLY, BOSS, ADD, NOBODY, SPELL };
