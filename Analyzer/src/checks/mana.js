/*
Maná
====

Cuánto tiempo pasó el personaje sin maná, hasta dónde bajó y cuántos
hechizos no salieron por falta de él. El maná se lee del registro avanzado:
cada lanzamiento, daño o curación que hace el personaje trae su maná en ese
momento. Entre dos lecturas se da por bueno el valor de la primera.

Solo para clases de maná (resource "mana" en sus datos).
*/

const { CHECKS } = require("../config");
const { finding } = require("../util/finding");
const { failureCategory } = require("../locale/failures");
const fmt = require("../util/format");

const C = CHECKS.MANA;
const MANA = 0;   // tipo de recurso del maná en el registro

// Lecturas [hora, maná, máximo] del personaje durante la pelea.
function manaSamples(ctx) {
  const out = [];
  for (const ev of ctx.fight.events) {
    const a = ev.adv;
    if (ctx.own(ev) && a && a.unit === ctx.player.guid && a.powerType === MANA && a.maxPower > 0) {
      out.push([ev.t, a.power, a.maxPower]);
    }
  }
  return out;
}

// Segundos por debajo de LOW_FRACTION, alargando cada lectura hasta la siguiente.
function lowSeconds(samples, end) {
  let total = 0;
  samples.forEach(([t, power, max], i) => {
    const next = i + 1 < samples.length ? samples[i + 1][0] : end;
    if (power / max < C.LOW_FRACTION) total += next - t;
  });
  return total;
}

function countOwn(ctx, test) {
  return ctx.fight.events.filter((ev) => ctx.own(ev) && test(ev)).length;
}

function run(ctx) {
  const { fight, cls } = ctx;
  const samples = manaSamples(ctx);
  if (samples.length === 0) return { findings: [], stats: {} };
  const low = lowSeconds(samples, fight.end);
  const share = low / fight.duration;
  const minPct = Math.min(...samples.map(([, p, m]) => (100 * p) / m));
  const noMana = countOwn(ctx, (ev) => ev.type === "SPELL_CAST_FAILED" && failureCategory(ev.failedType) === "noMana");
  const regens = countOwn(ctx, (ev) => ev.type === "SPELL_CAST_SUCCESS" && ev.spell && cls.manaRegenById.has(ev.spell.id));

  let kind = "good";
  if (share >= C.BAD_LOW_SHARE) kind = "bad";
  else if (share >= C.WARN_LOW_SHARE || noMana > 0) kind = "warn";

  const parts = [`Bajaste hasta el ${fmt.percent(minPct)}.`];
  if (noMana > 0) parts.push(`${noMana} ${noMana === 1 ? "hechizo no salió" : "hechizos no salieron"} por falta de maná.`);
  if (cls.manaRegen.length) parts.push(`${cls.manaRegen[0].name}: ${regens} ${regens === 1 ? "vez" : "veces"}.`);
  if (kind !== "good") parts.push(cls.advice.mana);
  const title = kind === "good" ? "Maná bien llevado" : `Sin maná el ${fmt.percent(100 * share)} de la pelea`;
  return {
    findings: [finding(kind, title, parts.join(" "))],
    stats: { lowManaSeconds: low, minManaPercent: minPct, noManaFailures: noMana, manaRegenCasts: regens },
  };
}

function applies(ctx) {
  return !!(ctx.cls && ctx.cls.resource === "mana");
}

module.exports = { id: "mana", applies, run };
