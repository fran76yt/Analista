/*
Mascota
=======

Para las clases que pelean con mascota (hasPet en sus datos): si estuvo en
la pelea, cuánto del daño hizo y si murió. Una mascota muerta y sin volver a
invocar es daño perdido el resto de la pelea.
*/

const { finding } = require("../util/finding");
const { isNpcTarget } = require("../model/actors");
const fmt = require("../util/format");

function petDamage(ctx) {
  let pet = 0;
  let all = 0;
  for (const ev of ctx.fight.events) {
    if (ev.suffix !== "DAMAGE" || !ctx.mine(ev) || !isNpcTarget(ev.dst.flags)) continue;
    all += ev.amount;
    if (!ctx.own(ev)) pet += ev.amount;
  }
  return { pet, all };
}

function run(ctx) {
  const { fight, pets, cls } = ctx;
  const present = fight.events.some((ev) => (ev.src && pets.has(ev.src.guid)) || (ev.dst && pets.has(ev.dst.guid)));
  if (!present) {
    return { findings: [finding("warn", "Sin mascota en la pelea", cls.advice.pet)], stats: { petShare: 0 } };
  }
  const { pet, all } = petDamage(ctx);
  const share = all ? (100 * pet) / all : 0;
  const deaths = fight.events.filter((ev) => ev.type === "UNIT_DIED" && pets.has(ev.dst.guid));
  const findings = deaths.map((d) =>
    finding("warn", `Tu mascota murió ${fmt.at(ctx.offset(d.t))}`, `${d.dst.name || "La mascota"} hacía el ${fmt.percent(share)} de tu daño. ${cls.advice.pet}`));
  return { findings, stats: { petShare: share, petDeaths: deaths.length } };
}

function applies(ctx) {
  return !!(ctx.cls && ctx.cls.hasPet);
}

module.exports = { id: "pet", applies, run };
