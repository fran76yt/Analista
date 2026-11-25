/*
Todas las comprobaciones
========================

Cada comprobación es un módulo con:

  id              nombre corto (las estadísticas se guardan con él)
  applies(ctx)    si tiene sentido para esta pelea y esta clase
  run(ctx)        { findings: [...], stats: {...} }

Para añadir una nueva basta con crear su archivo y ponerla en CHECKS. Una que
falle no tumba el análisis: se apunta como un punto "info" con el error y
las demás siguen.
*/

const { byImportance, finding } = require("../util/finding");

const CHECKS = [
  require("./deaths"),
  require("./rotation"),
  require("./activity"),
  require("./dots"),
  require("./mana"),
  require("./pet"),
  require("./failures"),
  require("./damage"),
];

function runOne(check, ctx) {
  try {
    return check.applies(ctx) ? check.run(ctx) : null;
  } catch (err) {
    return { findings: [finding("info", `No se pudo comprobar: ${check.id}`, String(err && err.message))], stats: {} };
  }
}

// Puntos de mejora (ordenados por importancia) y estadísticas de una pelea.
function runChecks(ctx) {
  const findings = [];
  const stats = {};
  for (const check of CHECKS) {
    const result = runOne(check, ctx);
    if (!result) continue;
    findings.push(...result.findings);
    Object.assign(stats, result.stats);
  }
  // sort es estable: dentro del mismo nivel se respeta el orden de CHECKS.
  findings.sort(byImportance);
  return { findings, stats };
}

module.exports = { runChecks, CHECKS };
