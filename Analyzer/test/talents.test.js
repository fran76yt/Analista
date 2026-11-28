// Talentos: leer lo que apunta el addon, saber cuáles llevabas en cada
// visita y usarlos en las reglas.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { parseSavedVariables } = require("../src/talents/savedVariables");
const { loadTalents, talentBook, talentsAt } = require("../src/talents/load");
const { buildRotation } = require("../src/rotation/parse");
const { createState } = require("../src/rotation/state");
const { conditionsMet } = require("../src/rotation/conditions");
const { formatRotation } = require("../src/rotation/format");
const { describeRule } = require("../src/rotation/describe");
const { analyzeEvents } = require("../src/analyze");
const { newLog, ME, BOSS, SPELL } = require("./helpers/log");

// Así escribe WoW las SavedVariables (tildes en UTF-8, comentarios "-- [n]").
const SAVED = `
AnalistaLog = nil
AnalistaTalents = {
["Player-1-0000000A"] = {
{
["time"] = 100,
["talents"] = {
{
["id"] = 17810,
["rank"] = 5,
["max"] = 5,
["name"] = "Corrupción mejorada",
}, -- [1]
},
}, -- [1]
{
["time"] = 200,
["talents"] = {
{
["id"] = 17810,
["rank"] = 5,
["max"] = 5,
["name"] = "Corrupci\\195\\179n mejorada",
}, -- [1]
{
["id"] = 1234,
["rank"] = 1,
["max"] = 1,
["name"] = "Arruinar",
}, -- [2]
},
}, -- [2]
},
}
`;

test("SavedVariables: tablas, listas, textos con tildes y escapes", () => {
  const vars = parseSavedVariables(SAVED);
  assert.equal(vars.AnalistaLog, null);
  const history = vars.AnalistaTalents["Player-1-0000000A"];
  assert.equal(history.length, 2);
  assert.equal(history[0].talents[0].name, "Corrupción mejorada");
  assert.equal(history[1].talents[0].name, "Corrupción mejorada", "los \\ddd son bytes UTF-8");
  assert.deepEqual(parseSavedVariables('X = { 1, "a", y = true, [3] = -2.5 }').X, { 1: 1, 2: "a", 3: -2.5, y: true });
  assert.deepEqual(parseSavedVariables("X = {}").X, []);
});

test("historial: los talentos de cada momento, de todas las cuentas", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "analista-talents-"));
  const file = path.join(dir, "Analista.lua");
  fs.writeFileSync(file, SAVED);
  const book = loadTalents([file]);
  const guid = "Player-1-0000000A";
  assert.equal(talentsAt(book, guid, 50), null, "antes de apuntarlos no se saben");
  assert.deepEqual([...talentsAt(book, guid, 150).ranks], [[17810, 5]]);
  assert.deepEqual([...talentsAt(book, guid, 999).ranks.keys()], [17810, 1234]);
  assert.equal(talentsAt(book, "Otro", 999), null);
  const changed = loadTalents([]);
  assert.notEqual(book.fingerprint, changed.fingerprint, "la huella cambia con el historial");
});

const RAW = {
  name: "Prueba", class: "WARLOCK",
  spells: { bolt: { name: "Descarga", ids: [686] }, drain: { name: "Drenar vida", ids: [689] } },
  talents: { wrack: { name: "Arruinar", ids: [1234] } },
  priority: [
    { cast: "bolt", when: { noTalent: "wrack" } },
    { cast: "drain", when: { talent: "wrack" } },
  ],
};

test("reglas con talentos: se comprueban, se escriben y se leen en palabras", () => {
  const rotation = buildRotation(RAW, "x");
  assert.equal(rotation.talents.get("wrack").name, "Arruinar");
  assert.throws(() => buildRotation({ ...RAW, priority: [{ cast: "bolt", when: { talent: "otro" } }] }, "x"),
    /habla del talento "otro", que no está en "talents"/);
  assert.match(formatRotation(RAW), /"talents": \{\n {4}"wrack": \{ "name": "Arruinar", "ids": \[1234\] \}/);
  assert.doesNotMatch(formatRotation({ ...RAW, talents: {} }), /"talents"/, "vacía no se escribe");
  assert.equal(describeRule(RAW, RAW.priority[0]), "Descarga, cuando no tienes el talento Arruinar");
});

test("condiciones de talento: con talentos sabidos y sin saberlos", () => {
  const rotation = buildRotation(RAW, "x");
  const stateWith = (talents) => createState({ fight: {}, player: { guid: "p" }, rotation, talents }).at(0);
  const withWrack = stateWith({ ranks: new Map([[1234, 1]]) });
  const without = stateWith({ ranks: new Map() });
  const unknown = stateWith(null);
  const [bolt, drain] = rotation.rules;
  assert.deepEqual([conditionsMet(withWrack, bolt), conditionsMet(withWrack, drain)], [false, true]);
  assert.deepEqual([conditionsMet(without, bolt), conditionsMet(without, drain)], [true, false]);
  assert.deepEqual([conditionsMet(unknown, bolt), conditionsMet(unknown, drain)], [true, true], "sin saberlos, valen");
});

test("cada visita lleva los talentos que tenía", () => {
  const log = newLog();
  log.zone(0, 33, "Mazmorra");
  log.start(10, 100, "Jefe");
  log.cast(11, ME, SPELL.CORRUPTION, BOSS);
  log.end(40, 100, "Jefe");
  const start = log.events()[0].t;
  const book = talentBook({ [ME.guid]: [{ time: start - 60, talents: [{ id: 1234, rank: 1, max: 1, name: "Arruinar" }] }] });
  const run = analyzeEvents(log.events(), { rotations: { rotations: [], errors: [] }, talents: book }).runs[0];
  assert.deepEqual(run.talents, [{ id: 1234, name: "Arruinar", rank: 1, max: 1 }]);
  const none = analyzeEvents(log.events(), { rotations: { rotations: [], errors: [] }, talents: talentBook() }).runs[0];
  assert.equal(none.talents, null);
});
