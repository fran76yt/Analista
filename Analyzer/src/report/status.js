/*
Qué va haciendo el analizador
=============================

El analizador cuenta lo que hace por uno de estos dos caminos, con los
mismos momentos (ready, analyzing, analyzed, error):

  * consola: texto para quien lo ejecuta a mano (npm run analyze, o
    Analizar.cmd);
  * JSON: una línea por momento, para la aplicación de escritorio
    (App/), que la lee de la salida del proceso y la enseña en su ventana:

      {"type":"ready","logs":"...","report":"..."}
      {"type":"analyzing"}
      {"type":"analyzed","time":"2026-11-25 12:30","files":2,"recent":[...],
       "warnings":["warlock-affliction.json: regla 3: ..."]}
      {"type":"error","message":"..."}

recent son las últimas visitas de todos los personajes, de la más nueva a
la más antigua: { character, zone, stamp, bosses, bad }.
*/

const { summaryLines } = require("./console");

const RECENT_RUNS = 10;

function badCount(run) {
  return run.fights.reduce((n, f) => n + f.findings.filter((x) => x.kind === "bad").length, 0);
}

// Últimas visitas de todos los personajes del informe.
function recentRuns(report) {
  const all = [];
  for (const c of report.characters) {
    for (const run of c.runs) {
      all.push({ character: c.name, zone: run.zone, stamp: run.stamp, bosses: run.fights.length, bad: badCount(run) });
    }
  }
  return all.sort((a, b) => (a.stamp < b.stamp ? 1 : a.stamp > b.stamp ? -1 : 0)).slice(0, RECENT_RUNS);
}

function consoleReporter(write = console.log, writeError = console.error) {
  return {
    ready: ({ logs }) => write(`Registros en ${logs}`),
    analyzing: () => {},
    analyzed: ({ report, files, out, first }) => {
      for (const w of report.warnings || []) writeError(`Rotación con errores, no se usa: ${w}`);
      if (first) {
        write(`${files} registros analizados`);
        write(summaryLines(report).join("\n"));
        write(`\nEscrito ${out}. En el juego: /reload y /analista.`);
      } else {
        write(`[${new Date().toLocaleTimeString()}] informe al día. En el juego: /reload`);
      }
    },
    watching: ({ logs }) => write(`Mirando ${logs}. Ctrl+C para salir.`),
    error: (err) => writeError("Error al analizar:", err.message),
  };
}

function jsonReporter(write = (s) => process.stdout.write(s + "\n")) {
  const emit = (obj) => write(JSON.stringify(obj));
  return {
    ready: ({ logs, out }) => emit({ type: "ready", logs, report: out }),
    analyzing: () => emit({ type: "analyzing" }),
    analyzed: ({ report, files }) => emit({ type: "analyzed", time: report.generated, files, recent: recentRuns(report), warnings: report.warnings || [] }),
    watching: ({ logs }) => emit({ type: "watching", logs }),
    error: (err) => emit({ type: "error", message: err.message }),
  };
}

module.exports = { consoleReporter, jsonReporter, recentRuns };
