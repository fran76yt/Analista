// Análisis completo de una visita inventada con dos jefes.

const test = require("node:test");
const assert = require("node:assert/strict");
const { newLog, ME, PET, BOSS, ALLY, SPELL } = require("./helpers/log");
const { analyzeEvents } = require("../src/analyze");

// Jefe 1 (100), de 10 a 70 s: Corrupción puesta de 11 a 41 y de 50 al
// final (50 de 60 s), maná por debajo del 10 % de 15,5 a 50, un fallo por
// maná, la mascota muere a los 30. Jefe 2 (200), de 100 a 130: Agonía, y el
// personaje muere a los 125.
function dungeon() {
  const log = newLog();
  log.zone(0, 33, "Mazmorra de prueba");
  log.start(10, 100, "Jefe");
  log.swing(12, PET, BOSS, 50);
  log.cast(11, ME, SPELL.CORRUPTION, BOSS, { power: 900 });
  log.aura(11, "APPLIED", ME, BOSS, SPELL.CORRUPTION);
  log.castStart(13, ME, SPELL.SHADOW_BOLT);
  log.cast(15.5, ME, SPELL.SHADOW_BOLT, BOSS, { power: 80 });
  log.damage(15.6, ME, BOSS, SPELL.SHADOW_BOLT, 300);
  log.failed(20, ME, SPELL.CORRUPTION, "No tienes suficiente maná");
  log.died(30, PET);
  log.cast(30, ME, SPELL.LIFE_TAP, ME, { power: 50 });
  log.aura(41, "REMOVED", ME, BOSS, SPELL.CORRUPTION);
  log.cast(50, ME, SPELL.CORRUPTION, BOSS, { power: 300 });
  log.aura(50, "APPLIED", ME, BOSS, SPELL.CORRUPTION);
  log.damage(60, ME, BOSS, SPELL.CORRUPTION, 300);
  log.damage(61, ALLY, BOSS, SPELL.HIT, 5000);
  log.end(70, 100, "Jefe");

  log.start(100, 200, "Otro jefe");
  log.cast(101, ME, SPELL.AGONY, BOSS, { power: 900 });
  log.aura(101, "APPLIED", ME, BOSS, SPELL.AGONY);
  log.damage(110, ME, BOSS, SPELL.AGONY, 600);
  log.damage(123, BOSS, ME, SPELL.HIT, 400);
  log.damage(124, BOSS, ME, SPELL.HIT, 500);
  log.died(125, ME);
  log.end(130, 200, "Otro jefe");
  log.zone(140, 0, "Mundo abierto");
  return analyzeEvents(log.events());
}

const titles = (fight) => fight.findings.map((f) => `${f.kind}: ${f.title}`);
const byTitle = (fight, re) => fight.findings.find((f) => re.test(f.title));

test("reconoce al personaje, su clase y la visita con sus jefes", () => {
  const a = dungeon();
  assert.deepEqual(a.player, { name: "Bruja", full: "Bruja-Reino-EU", guid: ME.guid, class: "WARLOCK" });
  assert.equal(a.runs.length, 1);
  assert.equal(a.runs[0].zone, "Mazmorra de prueba");
  assert.deepEqual(a.runs[0].fights.map((f) => [f.name, f.duration, f.success]), [["Jefe", 60, true], ["Otro jefe", 30, true]]);
});

test("DoTs: tiempo puesto y los que no se pusieron", () => {
  const [first] = dungeon().runs[0].fights;
  const corruption = byTitle(first, /^Corrupción/);
  assert.equal(corruption.kind, "warn");
  assert.match(corruption.title, /83 %/);
  assert.match(corruption.detail, /Se cayó 1 vez \(9 s sin el efecto\)/);
  const agony = byTitle(first, /^Maldición de agonía/);
  assert.equal(agony.kind, "bad");
  assert.match(agony.title, /ni una vez/);
  assert.equal(Math.round(first.stats.uptime.corruption), 83);
});

test("maná, mascota, actividad y daño", () => {
  const [first] = dungeon().runs[0].fights;
  const mana = byTitle(first, /maná/);
  assert.equal(mana.kind, "bad");
  assert.match(mana.detail, /1 hechizo no salió por falta de maná/);
  assert.match(mana.detail, /Transfusión de vida: 1 vez/);
  assert.equal(Math.round(first.stats.lowManaSeconds * 10) / 10, 34.5);
  assert.ok(byTitle(first, /^Tu mascota murió a los 20 s/));
  assert.equal(byTitle(first, /^Lanzando hechizos/).kind, "bad");
  // El daño del aliado no cuenta: 50 de la mascota + 300 + 300.
  assert.equal(first.stats.damage, 650);
  assert.equal(first.findings[0].kind, "bad", titles(first).join(" | "));
});

test("muertes con los golpes de antes", () => {
  const second = dungeon().runs[0].fights[1];
  const death = byTitle(second, /^Moriste/);
  assert.equal(death.title, "Moriste a los 25 s");
  assert.match(death.detail, /Golpe de Jefe 500; Golpe de Jefe 400/);
  assert.match(death.detail, /recibiste 900 de daño/);
  assert.equal(second.findings[0], death);
});

test("mide hasta la muerte del jefe, no cuenta la espera inicial y junta los fallos", () => {
  const log = newLog();
  log.zone(0, 33, "Mazmorra");
  log.start(0, 300, "Jefe");
  log.cast(5, ME, SPELL.CORRUPTION, BOSS, { power: 900 });
  log.aura(5, "APPLIED", ME, BOSS, SPELL.CORRUPTION);
  log.failed(8, ME, SPELL.CORRUPTION, "Fuera de alcance");
  log.failed(9, ME, SPELL.CORRUPTION, "No puedes ver al objetivo");
  log.damage(10, ME, BOSS, SPELL.CORRUPTION, 100);
  log.died(25, BOSS);
  log.aura(25, "REMOVED", ME, BOSS, SPELL.CORRUPTION);
  log.end(28, 300, "Jefe");
  const [fight] = analyzeEvents(log.events()).runs[0].fights;
  const dot = byTitle(fight, /^Corrupción/);
  assert.match(dot.title, /80 %/, "20 de 25 s: lo que va del pull a la muerte del jefe");
  assert.doesNotMatch(dot.detail, /últimos/);
  assert.match(byTitle(fight, /^Lanzando/).detail, /Empezaste a los 5 s del pull/);
  assert.equal(byTitle(fight, /fuera de alcance/).detail, "Corrupción 2.");
});

test("sin personaje que escriba el registro no hay análisis", () => {
  const log = newLog();
  log.zone(0, 33, "Mazmorra");
  assert.equal(analyzeEvents(log.events()), null);
});
