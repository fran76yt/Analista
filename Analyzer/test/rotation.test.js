// Rotaciones editables: leerlas, sus errores y juzgar cada pulsación.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { parseRotation } = require("../src/rotation/parse");
const { loadRotations, chooseRotation } = require("../src/rotation/load");
const { analyzeEvents } = require("../src/analyze");
const { newLog, ME, BOSS, ADD, SPELL } = require("./helpers/log");

// Rotación de prueba: Corrupción e Inmolar intercambiables (grupo), Descarga
// con maná, varita si no.
const TEXT = `
// comentario: se ignora
{
  "name": "Prueba", "class": "WARLOCK",
  "spells": {
    "corruption": { "name": "Corrupción", "ids": [6223], "duration": 18 },
    "immolate": { "name": "Inmolar", "ids": [1094], "duration": 15 },
    "shadowBolt": { "name": "Descarga", "ids": [1088] },
    "agony": { "name": "Agonía", "ids": [1014], "duration": 24 },
    "wand": { "name": "Varita", "ids": [5019], "auto": true }
  },
  "priority": [
    { "cast": "corruption", "group": "dots", "when": { "remainsBelow": 1 }, "why": "Renueva Corrupción." },
    { "cast": "immolate", "group": "dots", "when": { "remainsBelow": 1 }, "why": "Renueva Inmolar." },
    // { "cast": "agony", "when": { "missing": true } },
    { "cast": "shadowBolt", "when": { "manaAbove": 10 }, "why": "Relleno." },
    { "cast": "wand", "why": "Sin maná." }
  ]
}`;

const rotation = () => parseRotation(TEXT, "prueba.json");
const errorOf = (text) => { try { parseRotation(text, "x.json"); return null; } catch (e) { return e.message; } };

test("lee la rotación, con comentarios", () => {
  const r = rotation();
  assert.equal(r.name, "Prueba");
  assert.equal(r.rules.length, 4, "la regla comentada no cuenta");
  assert.equal(r.spellById.get(1094), "immolate");
  assert.equal(r.rules[0].group, "dots");
});

test("los errores dicen dónde están", () => {
  const base = JSON.parse(TEXT.replace(/^\s*\/\/.*$/gm, ""));
  const withRule = (rule) => JSON.stringify({ ...base, priority: [rule] });
  assert.match(errorOf("{ no es json"), /x\.json: no es un JSON válido/);
  assert.match(errorOf(withRule({ cast: "fireball" })), /regla 1: "cast" tiene que ser uno de los hechizos/);
  assert.match(errorOf(withRule({ cast: "corruption", when: { manaBajo: 5 } })), /la condición "manaBajo" no existe/);
  assert.match(errorOf(withRule({ cast: "corruption", when: { manaBelow: "poco" } })), /"manaBelow" tiene que ser un número/);
  assert.match(errorOf(withRule({ cast: "shadowBolt", when: { missing: true } })), /su hechizo necesita "duration"/);
  assert.match(errorOf(withRule({ cast: "corruption", when: { buff: "trance" } })), /habla del efecto "trance", que no está en "auras"/);
});

test("la carpeta: las buenas se usan, las malas se cuentan", () => {
  const dir = fs.mkdtempSync(path.join(require("os").tmpdir(), "analista-rot-"));
  fs.writeFileSync(path.join(dir, "buena.json"), TEXT);
  fs.writeFileSync(path.join(dir, "mala.json"), "{ roto");
  const { rotations, errors } = loadRotations(dir);
  assert.equal(rotations.length, 1);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /^mala\.json:/);
  assert.equal(chooseRotation(rotations, "WARLOCK", new Set([6223])), rotations[0]);
  assert.equal(chooseRotation(rotations, "WARRIOR", new Set([6223])), null);
});

// Jefe de 10 a 50 s (muere a los 50).
function fight(build) {
  const log = newLog();
  log.zone(0, 33, "Mazmorra");
  log.start(10, 100, "Jefe");
  log.damage(10.5, ME, BOSS, SPELL.HIT, 100);   // así se sabe quién es el jefe
  build(log);
  log.died(50, BOSS);
  log.end(50, 100, "Jefe");
  const a = analyzeEvents(log.events(), { rotations: { rotations: [rotation()], errors: [] } });
  return a.runs[0].fights[0];
}
const rot = (f) => f.stats.rotation;
const findingFor = (f, re) => f.findings.find((x) => re.test(x.title));

function bolt(log, t, mana = 900) {
  log.castStart(t, ME, SPELL.SHADOW_BOLT);
  log.cast(t + 2, ME, SPELL.SHADOW_BOLT, BOSS, { power: mana });
}

test("acierta y falla según la regla que tocaba", () => {
  const f = fight((log) => {
    log.cast(11, ME, SPELL.CORRUPTION, BOSS, { power: 900 });
    log.aura(11, "APPLIED", ME, BOSS, SPELL.CORRUPTION);
    log.castStart(12, ME, SPELL.IMMOLATE);
    log.cast(14, ME, SPELL.IMMOLATE, BOSS, { power: 900 });
    log.aura(14, "APPLIED", ME, BOSS, SPELL.IMMOLATE);
    bolt(log, 15);
    bolt(log, 18);
    // A los 28,5 a los dos les queda medio segundo: renovar Corrupción vale
    // (grupo). Inmolar cae a los 29 y se sigue con Descargas: fallo a los 31 y 34.
    log.cast(28.5, ME, SPELL.CORRUPTION, BOSS, { power: 900 });
    log.aura(28.5, "REFRESH", ME, BOSS, SPELL.CORRUPTION);
    log.aura(29, "REMOVED", ME, BOSS, SPELL.IMMOLATE);
    bolt(log, 31);
    bolt(log, 34);
  });
  assert.deepEqual([rot(f).decisions, rot(f).correct], [7, 5]);
  assert.match(findingFor(f, /^Rotación/).title, /71 % de aciertos/);
  const mistake = findingFor(f, /cuando tocaba/);
  assert.equal(mistake.title, "2 veces Descarga cuando tocaba Inmolar");
  assert.match(mistake.detail, /Renueva Inmolar\. Fue a los 21 s, 24 s\./);
});

test("grupo: al empezar da igual qué DoT va primero", () => {
  const f = fight((log) => {
    log.castStart(11, ME, SPELL.IMMOLATE);   // tocaba Corrupción (primera del grupo), vale Inmolar
    log.cast(13, ME, SPELL.IMMOLATE, BOSS, { power: 900 });
    log.aura(13, "APPLIED", ME, BOSS, SPELL.IMMOLATE);
    log.cast(14, ME, SPELL.CORRUPTION, BOSS, { power: 900 });
    log.aura(14, "APPLIED", ME, BOSS, SPELL.CORRUPTION);
    bolt(log, 16);
    bolt(log, 19);
    bolt(log, 22);
  });
  assert.equal(rot(f).correct, rot(f).decisions);
});

test("margen de reacción, objetivos que no son el jefe y hechizos que no conoces", () => {
  const f = fight((log) => {
    log.cast(11, ME, SPELL.CORRUPTION, BOSS, { power: 900 });
    log.aura(11, "APPLIED", ME, BOSS, SPELL.CORRUPTION);
    bolt(log, 12);
    bolt(log, 15);
    bolt(log, 18);
    // Corrupción caería a los 29, pero se quita antes (a los 26): la Descarga
    // empezada a los 26,5 no es fallo (acaba de pasar).
    log.aura(26, "REMOVED", ME, BOSS, SPELL.CORRUPTION);
    bolt(log, 26.5);
    log.cast(29, ME, SPELL.CORRUPTION, ADD, { power: 900 });   // a un esbirro: no se juzga
    log.cast(30, ME, SPELL.CORRUPTION, BOSS, { power: 900 });
    log.aura(30, "APPLIED", ME, BOSS, SPELL.CORRUPTION);
  });
  // Inmolar no se usó nunca en la visita: no se pide. 6 decisiones, todas bien.
  assert.deepEqual([rot(f).decisions, rot(f).correct], [6, 6]);
});

test("varita: solo el primer disparo decide, pero seguir disparando cuando tocaba otra cosa es fallo", () => {
  const f = fight((log) => {
    log.cast(11, ME, SPELL.CORRUPTION, BOSS, { power: 900 });
    log.aura(11, "APPLIED", ME, BOSS, SPELL.CORRUPTION);
    bolt(log, 12);
    bolt(log, 15, 50);   // la última Descarga deja el maná al 5 %
    for (let t = 18; t < 40; t += 1.5) {
      log.castStart(t, ME, SPELL.WAND);
      log.cast(t + 0.5, ME, SPELL.WAND, BOSS, { power: 50 });
    }
    log.aura(29, "REMOVED", ME, BOSS, SPELL.CORRUPTION);
  });
  // Corrupción, 2 Descargas, el primer disparo y una sola vez "seguiste
  // disparando sin Corrupción".
  assert.deepEqual([rot(f).decisions, rot(f).correct], [5, 4]);
  assert.equal(findingFor(f, /cuando tocaba/).title, "1 vez Varita cuando tocaba Corrupción");
});
