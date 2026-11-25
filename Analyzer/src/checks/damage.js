/*
Daño hecho
==========

El daño del personaje y de sus mascotas a enemigos, su DPS y de qué hechizos
sale. No juzga nada por sí sola: el DPS solo dice algo comparado con otras
veces contra el mismo jefe, y eso lo hace history.js con todas las visitas.

SWING_DAMAGE_LANDED repite el daño cuerpo a cuerpo ya contado en SWING_DAMAGE
(con los datos de quien lo recibe), así que no se suma.
*/

const { CHECKS } = require("../config");
const { isNpcTarget } = require("../model/actors");

const MELEE = "Cuerpo a cuerpo";

function sourceLabel(ctx, ev) {
  const spell = ev.spell ? ev.spell.name : MELEE;
  return ctx.own(ev) ? spell : `${ev.src.name || "Mascota"}: ${spell}`;
}

function run(ctx) {
  const { fight } = ctx;
  const bySource = new Map();
  let total = 0;
  for (const ev of fight.events) {
    if (ev.suffix !== "DAMAGE" || !ctx.mine(ev) || !isNpcTarget(ev.dst.flags)) continue;
    total += ev.amount;
    const label = sourceLabel(ctx, ev);
    bySource.set(label, (bySource.get(label) || 0) + ev.amount);
  }
  const top = [...bySource.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, CHECKS.DAMAGE.TOP_SPELLS)
    .map(([name, amount]) => ({ name, amount, share: total ? (100 * amount) / total : 0 }));
  return {
    findings: [],
    stats: { damage: total, dps: fight.duration > 0 ? total / fight.duration : 0, topSpells: top },
  };
}

module.exports = { id: "damage", applies: () => true, run };
