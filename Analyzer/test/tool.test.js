// Lo que usa el editor de la aplicación: escribir, comprobar y guardar.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { formatRotation, headerOf } = require("../src/rotation/format");
const { parseRotation, readRaw } = require("../src/rotation/parse");
const { describeRule } = require("../src/rotation/describe");
const rotations = require("../src/tool/rotations");
const { schema } = require("../src/tool/schema");

const RAW = {
  priority: [
    { why: "Relleno.", cast: "bolt", when: { manaAbove: 10 } },
    { cast: "dot", when: { remainsBelow: 1.5, timeToDieAbove: 9 }, off: true, note: "probando" },
  ],
  class: "WARLOCK",
  name: "Prueba",
  spells: { bolt: { ids: [686], name: "Descarga" }, dot: { name: "Corrupción", ids: [172], duration: 18 } },
};

const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), "analista-tool-"));

test("escribir: orden fijo, una regla por línea y se vuelve a leer igual", () => {
  const text = formatRotation(RAW, "// cabecera");
  assert.match(text, /^\/\/ cabecera\n\{\n  "name": "Prueba",\n  "class": "WARLOCK",/);
  assert.match(text, /"bolt": \{ "name": "Descarga", "ids": \[686\] \}/);
  assert.match(text, /\{ "cast": "bolt", "when": \{ "manaAbove": 10 \},\n {6}"why": "Relleno\." \}/);
  assert.match(text, /"auras": \{\}/);
  assert.deepEqual(readRaw(text, "x"), { ...RAW, auras: {} });
  assert.equal(parseRotation(text, "x").rules.length, 1, "la desactivada no cuenta");
});

test("cabecera: solo los comentarios del principio", () => {
  assert.equal(headerOf("// a\n//\n// b\n\n{\n// dentro\n}"), "// a\n//\n// b");
  assert.equal(headerOf("{}"), "");
});

test("una regla en palabras", () => {
  assert.equal(describeRule(RAW, RAW.priority[1]),
    "Corrupción, cuando a Corrupción le quedan menos de 1,5 s en el jefe y al jefe le quedan más de 9 s de vida");
  assert.equal(describeRule(RAW, { cast: "bolt" }), "Descarga, siempre");
  assert.equal(describeRule(RAW, { cast: "dot", when: { missing: false } }), "Corrupción, cuando el jefe tiene Corrupción");
});

test("comprobar: errores en palabras, también todas desactivadas", () => {
  assert.equal(rotations.check(RAW).ok, true);
  const allOff = { ...RAW, priority: [{ ...RAW.priority[1] }] };
  assert.match(rotations.check(allOff).error, /todas las reglas están desactivadas/);
  assert.match(rotations.check({ ...RAW, priority: [{ cast: "bolt", when: { remainsAbove: 2 } }] }).error, /necesita "duration"/);
});

test("guardar: conserva la cabecera, hace copia y no sale de la carpeta", () => {
  const dir = tmpDir();
  fs.writeFileSync(path.join(dir, "a.json"), "// mi cabecera\n{}");
  const result = rotations.save("a.json", RAW, dir);
  assert.equal(result.error, null);
  const text = fs.readFileSync(path.join(dir, "a.json"), "utf8");
  assert.match(text, /^\/\/ mi cabecera\n\{/);
  assert.deepEqual(fs.readdirSync(path.join(dir, "Backups")), [result.backup]);
  assert.equal(rotations.read("a.json", dir).rotation.name, "Prueba");
  fs.writeFileSync(path.join(dir, "vacia.json"), '{ "name": "Vacía", "class": "WARRIOR" }');
  const empty = rotations.read("vacia.json", dir);
  assert.deepEqual([empty.ok, /falta "spells"/.test(empty.error)], [true, true], "con errores también se abre");
  assert.match(rotations.save("nueva.json", RAW, dir).file, /nueva\.json/);
  assert.match(fs.readFileSync(path.join(dir, "nueva.json"), "utf8"), /^\/\/ Prueba\n/);
  assert.throws(() => rotations.save("../fuera.json", RAW, dir), /no válido/);
  assert.throws(() => rotations.read("no.json", dir), /no existe/);
});

test("la lista de rotaciones dice cuáles tienen errores", () => {
  const dir = tmpDir();
  fs.writeFileSync(path.join(dir, "buena.json"), formatRotation(RAW));
  fs.writeFileSync(path.join(dir, "mala.json"), '{ "name": "Rota", "class": "X" }');
  const { files } = rotations.list(dir);
  assert.deepEqual(files.map((f) => [f.file, f.name, !!f.error]), [["buena.json", "Prueba", false], ["mala.json", "Rota", true]]);
});

test("el esquema para el editor sale de la tabla de condiciones", () => {
  const conds = schema().conditions;
  const remains = conds.find((c) => c.key === "remainsBelow");
  assert.equal(remains.needsDuration, true);
  assert.equal(remains.unit, "s");
  assert.ok(conds.find((c) => c.key === "missing").phraseFalse);
  const initial = (key) => conds.find((c) => c.key === key).initial;
  assert.deepEqual([initial("remainsBelow"), initial("manaBelow"), initial("levelBelow"), initial("buff")], [2, 20, 30, null]);
});

test("nivel: se mira el del registro y, si no lo trae, la regla vale", () => {
  const { conditionsMet } = require("../src/rotation/conditions");
  const rule = { cast: "bolt", when: { levelBelow: 30 } };
  const at = (level) => ({ level: () => level });
  assert.deepEqual([conditionsMet(at(20), rule), conditionsMet(at(30), rule), conditionsMet(at(null), rule)], [true, false, true]);
});
