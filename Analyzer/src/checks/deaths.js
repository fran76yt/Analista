/*
Muertes
=======

Cada vez que el personaje murió en la pelea: cuándo, los últimos golpes que
recibió (qué y de quién) y cuánto daño le entró en los segundos de antes.
Es lo primero que mirar: morir cuesta más daño que cualquier otro fallo.
*/

const { CHECKS } = require("../config");
const { finding } = require("../util/finding");
const fmt = require("../util/format");

const C = CHECKS.DEATH;
const MELEE = "cuerpo a cuerpo";

function hitText(ev) {
  const what = ev.spell ? ev.spell.name : MELEE;
  const who = ev.src && ev.src.name ? ` de ${ev.src.name}` : "";
  return `${what}${who} ${fmt.number(ev.amount)}`;
}

function recap(ctx, deathTime) {
  const hits = ctx.fight.events.filter((ev) =>
    ev.suffix === "DAMAGE" && ev.dst.guid === ctx.player.guid && ev.t <= deathTime && ev.t >= deathTime - C.RECAP_SECONDS);
  const total = hits.reduce((s, ev) => s + ev.amount, 0);
  return { total, last: hits.slice(-C.RECAP_HITS).reverse() };
}

function run(ctx) {
  const deaths = ctx.fight.events.filter((ev) => ev.type === "UNIT_DIED" && ev.dst.guid === ctx.player.guid);
  const findings = deaths.map((death) => {
    const r = recap(ctx, death.t);
    const detail = r.last.length
      ? `Lo último que te dio: ${r.last.map(hitText).join("; ")}. En los ${C.RECAP_SECONDS} s de antes recibiste ${fmt.number(r.total)} de daño.`
      : "El registro no trae golpes justo antes.";
    return finding("bad", `Moriste ${fmt.at(ctx.offset(death.t))}`, detail);
  });
  return { findings, stats: { deaths: deaths.length } };
}

module.exports = { id: "deaths", applies: () => true, run };
