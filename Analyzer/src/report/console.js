/*
Resumen en la consola
=====================

Lo que se ve al ejecutar el analizador: qué personajes y jefes hay en el
informe y, de la visita más reciente, los puntos de mejora de cada jefe. El
detalle completo está en el juego.
*/

const fmt = require("../util/format");

const MARK = { bad: "✗", warn: "!", info: "·", good: "✓" };

function fightLines(f) {
  const head = `  ${f.name} (${fmt.seconds(f.duration)}, ${fmt.number(f.dps)} DPS${f.success ? "" : ", sin matar"})`;
  return [head, ...f.findings.map((x) => `      ${MARK[x.kind]} ${x.title}`)];
}

function summaryLines(report) {
  const lines = [`Informe del ${report.generated}`];
  for (const c of report.characters) {
    const fights = c.runs.reduce((n, r) => n + r.fights.length, 0);
    lines.push("", `${c.name} (${c.class || "clase sin datos"}): ${c.runs.length} visitas, ${fights} jefes`);
    const last = c.runs[0];
    if (!last) continue;
    lines.push(`Última visita: ${last.zone}, ${last.stamp}`);
    for (const f of last.fights) lines.push(...fightLines(f));
  }
  return lines;
}

module.exports = { summaryLines };
