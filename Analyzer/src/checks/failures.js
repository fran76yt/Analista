/*
Lanzamientos fallidos
=====================

Los que el juego rechazó: pulsar un hechizo aún en reutilización, estar
fuera de alcance o sin línea de visión. Pulsar antes de tiempo no cuesta
daño por sí solo, pero muchas veces seguidas suele querer decir que se
espera al hechizo en lugar de lanzar otro mientras. La falta de maná la
cuenta mana.js.
*/

const { CHECKS } = require("../config");
const { finding } = require("../util/finding");
const { failureCategory } = require("../locale/failures");

const C = CHECKS.FAILURES;

// { categoría: { total, bySpell: Map(nombre -> veces) } }
function groupFailures(ctx) {
  const groups = {};
  for (const ev of ctx.fight.events) {
    if (!ctx.own(ev) || ev.type !== "SPELL_CAST_FAILED") continue;
    const cat = failureCategory(ev.failedType);
    const g = (groups[cat] = groups[cat] || { total: 0, bySpell: new Map() });
    g.total++;
    const name = ev.spell ? ev.spell.name : "?";
    g.bySpell.set(name, (g.bySpell.get(name) || 0) + 1);
  }
  return groups;
}

// "Corrupción 3, Inmolar 1", sumando los grupos que se le pasen.
function listSpells(...groups) {
  const total = new Map();
  for (const g of groups) for (const [n, c] of g.bySpell) total.set(n, (total.get(n) || 0) + c);
  return [...total.entries()].sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n} ${c}`).join(", ");
}

function run(ctx) {
  const groups = groupFailures(ctx);
  const findings = [];
  const notReady = groups.notReady;
  if (notReady && notReady.total >= C.NOT_READY_WARN) {
    findings.push(finding("warn", `${notReady.total} pulsaciones de hechizos aún no listos`,
      `${listSpells(notReady)}. Mientras esperas a que vuelva, lanza otra cosa.`));
  }
  const position = ["outOfRange", "lineOfSight"].map((k) => groups[k]).filter(Boolean);
  const positionTotal = position.reduce((s, g) => s + g.total, 0);
  if (positionTotal > 0) {
    findings.push(finding("info", `${positionTotal} ${positionTotal === 1 ? "lanzamiento" : "lanzamientos"} fuera de alcance o sin línea de visión`,
      listSpells(...position) + "."));
  }
  const stats = {};
  for (const [cat, g] of Object.entries(groups)) stats[cat] = g.total;
  return { findings, stats: { failures: stats } };
}

module.exports = { id: "failures", applies: () => true, run };
