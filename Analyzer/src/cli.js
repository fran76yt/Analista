#!/usr/bin/env node
/*
Analizador de Analista
==========================

Lee los registros de combate del juego (Logs/WoWCombatLog-*.txt), analiza
las peleas contra jefes del personaje que los escribió y deja el informe en
Data/Report.lua, que el addon enseña en el juego tras un /reload.

  node src/cli.js              analiza una vez y termina
  node src/cli.js --watch      sigue mirando Logs y vuelve a analizar cuando
                               el juego escribe (para dejarlo abierto mientras
                               se juega), cuando se edita una rotación o
                               cuando el juego guarda los talentos

Opciones:
  --logs <carpeta>   otra carpeta de registros (por defecto, la del juego)
  --out <archivo>    otro archivo de salida (por defecto, Data/Report.lua)
  --no-cache         vuelve a leer todos los registros
  --quiet            sin resumen en la consola
  --status-json      cuenta lo que hace en JSON, una línea por momento (lo usa
                     la aplicación de escritorio, App/). Con --watch, además,
                     analiza en el momento si recibe "analyze" por la entrada
                     y termina cuando la entrada se cierra (al cerrarse la
                     aplicación).
*/

const fs = require("fs");
const readline = require("readline");
const { PATHS, WATCH_DELAY_MS } = require("./config");
const { analyzeFile } = require("./analyze");
const { cached } = require("./cache");
const { buildHistory } = require("./history");
const { buildReport, writeReport } = require("./report/build");
const { consoleReporter, jsonReporter } = require("./report/status");
const { loadRotations } = require("./rotation/load");
const { loadTalents, savedVariablesDirs } = require("./talents/load");
const { logFiles } = require("./log/files");

function parseArgs(argv) {
  const opts = { logs: PATHS.LOGS, out: PATHS.REPORT, watch: false, cache: true, quiet: false, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--logs") opts.logs = argv[++i];
    else if (a === "--out") opts.out = argv[++i];
    else if (a === "--watch") opts.watch = true;
    else if (a === "--no-cache") opts.cache = false;
    else if (a === "--quiet") opts.quiet = true;
    else if (a === "--status-json") opts.json = true;
    else throw new Error(`Opción desconocida: ${a}`);
  }
  return opts;
}

// Las rotaciones y los talentos se leen una vez por análisis: así una
// rotación editada o unos talentos nuevos se notan en el siguiente, sin
// reiniciar.
async function analyzeAll(opts) {
  const files = logFiles(opts.logs);
  const rotations = loadRotations();
  const talents = loadTalents();
  const analyze = (file) => analyzeFile(file, { rotations, talents });
  const analyses = [];
  for (const file of files) analyses.push(await cached(file, analyze, { enabled: opts.cache, extra: talents.fingerprint }));
  const report = buildReport(buildHistory(analyses), new Date(), rotations.errors);
  writeReport(opts.out, report);
  return { files: files.length, report };
}

function reporterFor(opts) {
  if (opts.json) return jsonReporter();
  if (opts.quiet) return { ready() {}, analyzing() {}, analyzed() {}, watching() {}, error: consoleReporter().error };
  return consoleReporter();
}

// Analiza y lo cuenta. Nunca deja escapar un error: en modo vigilancia, uno
// solo (un registro a medio escribir) no debe parar el programa.
function analyzer(opts, reporter) {
  let first = true;
  return async function analyzeAndReport() {
    reporter.analyzing();
    try {
      const { files, report } = await analyzeAll(opts);
      reporter.analyzed({ report, files, out: opts.out, first });
      first = false;
      return true;
    } catch (err) {
      reporter.error(err);
      return false;
    }
  };
}

// Vuelve a analizar cuando Logs lleva WATCH_DELAY_MS sin cambiar: el juego
// escribe a ráfagas y no merece la pena analizar a mitad de una. Devuelve
// una función para analizar ya, sin esperar.
function watch(opts, analyzeAndReport, reporter) {
  let timer = null;
  let running = false;
  let again = false;
  const runNow = async () => {
    clearTimeout(timer);
    if (running) { again = true; return; }
    running = true;
    await analyzeAndReport();
    running = false;
    if (again) { again = false; runNow(); }
  };
  const later = () => { clearTimeout(timer); timer = setTimeout(runNow, WATCH_DELAY_MS); };
  fs.watch(opts.logs, (_, name) => { if (name && PATHS.LOG_PATTERN.test(name)) later(); });
  if (fs.existsSync(PATHS.ROTATIONS)) fs.watch(PATHS.ROTATIONS, (_, name) => { if (name && /\.json$/i.test(name)) later(); });
  // Los talentos: WoW reescribe las SavedVariables al hacer /reload o salir.
  for (const dir of savedVariablesDirs()) fs.watch(dir, (_, name) => { if (name === PATHS.SAVED_VARIABLES) later(); });
  reporter.watching({ logs: opts.logs });
  return runNow;
}

// Órdenes de la aplicación de escritorio por la entrada estándar.
function listenToApp(runNow) {
  const input = readline.createInterface({ input: process.stdin });
  input.on("line", (line) => { if (line.trim() === "analyze") runNow(); });
  input.on("close", () => process.exit(0));
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const reporter = reporterFor(opts);
  if (!fs.existsSync(opts.logs)) throw new Error(`No existe la carpeta de registros: ${opts.logs}`);
  reporter.ready({ logs: opts.logs, out: opts.out });
  const analyzeAndReport = analyzer(opts, reporter);
  const ok = await analyzeAndReport();
  if (!opts.watch) {
    process.exitCode = ok ? 0 : 1;
    return;
  }
  const runNow = watch(opts, analyzeAndReport, reporter);
  if (opts.json) listenToApp(runNow);
}

main().catch((err) => {
  const opts = (() => { try { return parseArgs(process.argv.slice(2)); } catch { return {}; } })();
  if (opts.json) jsonReporter().error(err);
  else console.error(err.message);
  process.exit(1);
});
