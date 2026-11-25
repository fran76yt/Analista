/*
Juntar registros y comparar con otras veces
===========================================

Cada registro se analiza por separado (analyze.js). Aquí se juntan por
personaje todas sus visitas, de la más antigua a la más nueva, y cada pelea
contra un jefe se compara con las anteriores contra ese mismo jefe: tu DPS
frente al mejor y al de la vez anterior. Es lo que dice si vas mejorando.
*/

const { MAX_RUNS_PER_CHARACTER } = require("./config");
const { finding, byImportance } = require("./util/finding");
const fmt = require("./util/format");

// Personajes { full -> { name, full, class, runs } } a partir de los análisis.
function groupByCharacter(analyses) {
  const characters = new Map();
  for (const a of analyses) {
    if (!a || !a.player) continue;
    const key = a.player.full;
    const c = characters.get(key) || { name: a.player.name, full: key, class: null, runs: [] };
    c.class = a.player.class || c.class;
    c.runs.push(...a.runs);
    characters.set(key, c);
  }
  for (const c of characters.values()) c.runs.sort((x, y) => x.start - y.start);
  return characters;
}

function compareText(dps, best, last) {
  const parts = [`Tu mejor contra este jefe: ${fmt.number(best.stats.dps)} (${best.stamp.slice(0, 10)}).`];
  if (last !== best) parts.push(`La vez anterior: ${fmt.number(last.stats.dps)}.`);
  if (dps > best.stats.dps) parts.unshift("¡Tu mejor marca!");
  return parts.join(" ");
}

// Añade a cada pelea la comparación con las anteriores del mismo jefe.
function addComparisons(character) {
  const seen = new Map();   // encounterId -> peleas anteriores
  for (const run of character.runs) {
    for (const fight of run.fights) {
      const previous = seen.get(fight.encounterId) || [];
      const dps = fight.stats.dps || 0;
      if (previous.length) {
        const best = previous.reduce((a, b) => ((b.stats.dps || 0) > (a.stats.dps || 0) ? b : a));
        const last = previous[previous.length - 1];
        fight.stats.bestDps = best.stats.dps;
        fight.stats.lastDps = last.stats.dps;
        const kind = dps > best.stats.dps ? "good" : "info";
        fight.findings.push(finding(kind, `${fmt.number(dps)} de DPS`, compareText(dps, best, last)));
        fight.findings.sort(byImportance);
      }
      previous.push(fight);
      seen.set(fight.encounterId, previous);
    }
  }
}

// Lista de personajes con sus visitas (las MAX más recientes) y comparaciones.
function buildHistory(analyses) {
  const characters = [...groupByCharacter(analyses).values()];
  for (const c of characters) {
    addComparisons(c);
    c.runs = c.runs.slice(-MAX_RUNS_PER_CHARACTER);
  }
  return characters;
}

module.exports = { buildHistory };
