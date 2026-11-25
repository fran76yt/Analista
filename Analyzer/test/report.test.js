// Juntar registros, comparar con otras veces, caché e informe para el juego.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { buildHistory } = require("../src/history");
const { buildReport, reportSource, writeReport } = require("../src/report/build");
const { cached } = require("../src/cache");

function analysis(start, dps) {
  return {
    player: { name: "Bruja", full: "Bruja-Reino-EU", class: "WARLOCK" },
    runs: [{
      zone: "Mazmorra", stamp: `2026-11-2${start} 22:00`, start,
      fights: [{ name: "Jefe", encounterId: 100, stamp: `2026-11-2${start} 22:05`, start, duration: 30, success: true,
        findings: [{ kind: "bad", title: "Algo", detail: "" }], stats: { dps } }],
    }],
  };
}

test("compara cada jefe con las veces anteriores", () => {
  // Desordenados a propósito: se ordenan por fecha.
  const [c] = buildHistory([analysis(3, 30), analysis(1, 20), analysis(2, 25)]);
  assert.equal(c.runs.length, 3);
  const [first, second, third] = c.runs.map((r) => r.fights[0]);
  assert.equal(first.findings.length, 1, "la primera vez no hay con qué comparar");
  const cmp = third.findings.find((f) => /DPS/.test(f.title));
  assert.equal(cmp.kind, "good");
  assert.match(cmp.detail, /¡Tu mejor marca! Tu mejor contra este jefe: 25 \(2026-11-22\)/);
  assert.equal(third.stats.bestDps, 25);
  assert.equal(second.stats.lastDps, 20);
  assert.equal(third.findings[0].kind, "bad", "lo malo sigue primero");
});

test("el informe va de la visita más nueva a la más antigua", () => {
  const report = buildReport(buildHistory([analysis(1, 20), analysis(2, 25)]), new Date(2026, 10, 25, 9, 5));
  assert.equal(report.generated, "2026-11-25 09:05");
  const [c] = report.characters;
  assert.deepEqual([c.name, c.class], ["Bruja", "WARLOCK"]);
  assert.equal(c.runs[0].stamp, "2026-11-22 22:00");
  assert.equal(c.runs[0].fights[0].dps, 25);
  const src = reportSource(report);
  assert.match(src, /^-- Archivo generado/);
  assert.match(src, /AnalistaData = \{/);
  assert.doesNotMatch(src, /guid/, "el GUID no hace falta en el juego");
});

test("escribe el informe y reutiliza la caché mientras el registro no cambia", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "analista-"));
  const out = path.join(dir, "Data", "Report.lua");
  writeReport(out, buildReport([], new Date()));
  assert.match(fs.readFileSync(out, "utf8"), /characters = \{\}/);
  assert.ok(!fs.existsSync(out + ".tmp"));

  const logFile = path.join(dir, "WoWCombatLog-1.txt");
  fs.writeFileSync(logFile, "x");
  let calls = 0;
  const analyze = async () => { calls++; return { n: calls }; };
  const cacheDir = path.join(dir, "cache");
  assert.deepEqual(await cached(logFile, analyze, { dir: cacheDir }), { n: 1 });
  assert.deepEqual(await cached(logFile, analyze, { dir: cacheDir }), { n: 1 });
  fs.appendFileSync(logFile, "más");
  assert.deepEqual(await cached(logFile, analyze, { dir: cacheDir }), { n: 2 });
  assert.equal(calls, 2);
});
