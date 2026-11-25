// Lo que cuenta el analizador a la aplicación de escritorio (JSON por líneas).

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { jsonReporter, recentRuns } = require("../src/report/status");
const { newLog, ME, BOSS, SPELL } = require("./helpers/log");

const fight = (bad) => ({ findings: Array.from({ length: bad }, () => ({ kind: "bad" })).concat([{ kind: "good" }]) });

test("últimas visitas de todos los personajes, de la más nueva a la más antigua", () => {
  const report = { characters: [
    { name: "A", runs: [{ zone: "Z1", stamp: "2026-11-20 20:00", fights: [fight(2)] }] },
    { name: "B", runs: [{ zone: "Z2", stamp: "2026-11-24 22:00", fights: [fight(1), fight(3)] }] },
  ] };
  assert.deepEqual(recentRuns(report), [
    { character: "B", zone: "Z2", stamp: "2026-11-24 22:00", bosses: 2, bad: 4 },
    { character: "A", zone: "Z1", stamp: "2026-11-20 20:00", bosses: 1, bad: 2 },
  ]);
});

test("una línea JSON por momento", () => {
  const lines = [];
  const r = jsonReporter((s) => lines.push(JSON.parse(s)));
  r.ready({ logs: "L", out: "O" });
  r.analyzed({ report: { generated: "2026-11-25 10:00", characters: [] }, files: 3 });
  r.error(new Error("mal"));
  assert.deepEqual(lines, [
    { type: "ready", logs: "L", report: "O" },
    { type: "analyzed", time: "2026-11-25 10:00", files: 3, recent: [], warnings: [] },
    { type: "error", message: "mal" },
  ]);
});

test("el programa entero con --status-json sobre una carpeta de registros", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "analista-cli-"));
  const log = newLog();
  log.zone(0, 33, "Mazmorra");
  log.start(10, 100, "Jefe");
  log.cast(11, ME, SPELL.CORRUPTION, BOSS, { power: 900 });
  log.damage(12, ME, BOSS, SPELL.CORRUPTION, 100);
  log.end(40, 100, "Jefe");
  fs.writeFileSync(path.join(dir, "WoWCombatLog-112426_220000.txt"), log.text());
  const out = path.join(dir, "Report.lua");
  const cli = path.join(__dirname, "..", "src", "cli.js");
  const stdout = execFileSync(process.execPath, [cli, "--logs", dir, "--out", out, "--no-cache", "--status-json"], { encoding: "utf8" });
  const events = stdout.trim().split("\n").map((l) => JSON.parse(l));
  assert.deepEqual(events.map((e) => e.type), ["ready", "analyzing", "analyzed"]);
  assert.deepEqual(events[2].recent, [{ character: "Bruja", zone: "Mazmorra", stamp: "2026-11-24 22:00", bosses: 1, bad: events[2].recent[0].bad }]);
  assert.ok(fs.readFileSync(out, "utf8").includes("AnalistaData"));
});
