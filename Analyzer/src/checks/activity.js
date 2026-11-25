/*
Tiempo lanzando hechizos
========================

El "Always Be Casting": qué parte de la pelea estuvo el personaje haciendo
algo. Se cuenta como ocupado:

  * un hechizo con tiempo de lanzamiento, de SPELL_CAST_START a que sale (o
    falla), y como poco el tiempo global de reutilización;
  * un instantáneo, el tiempo global (GCD) desde que sale;
  * un canalizado (Drenar vida...), hasta que se quita su efecto o hasta lo
    que dura, si el registro no dice cuándo acabó.

La varita también cuenta: cada disparo es un lanzamiento con su tiempo. Lo
que queda son los huecos sin hacer nada; los de más de GAP_SECONDS se
enseñan con su momento. El tiempo muerto no cuenta, ni a favor ni en contra.

Se mide desde la primera acción: esperar al principio a que el tanque coja
el agro es lo correcto, así que no cuenta como estar parado. Si esa espera
es larga, se dice aparte.
*/

const { GCD, CHECKS } = require("../config");
const { finding, levelAbove } = require("../util/finding");
const { union, clip, covered, gaps, subtract } = require("../util/intervals");
const fmt = require("../util/format");

const C = CHECKS.ACTIVITY;

// Cuándo acaba la canalización empezada en t: al quitarse su efecto o al
// lanzar otra cosa (que la corta), y como tarde a lo que dura.
function channelEnd(ctx, ev, channel) {
  const limit = ev.t + channel.seconds;
  for (const other of ctx.fight.events) {
    if (other.t <= ev.t) continue;
    if (other.t > limit) break;
    if (!ctx.own(other) || !other.spell) continue;
    const sameSpell = other.spell.id === ev.spell.id;
    if (sameSpell && other.type === "SPELL_AURA_REMOVED") return other.t;
    if (!sameSpell && (other.type === "SPELL_CAST_START" || other.type === "SPELL_CAST_SUCCESS")) return other.t;
  }
  return limit;
}

// Intervalos en los que el personaje estuvo ocupado.
function busyIntervals(ctx) {
  const busy = [];
  const casting = new Map();   // ID del hechizo -> cuándo empezó a lanzarse
  for (const ev of ctx.fight.events) {
    if (!ctx.own(ev) || !ev.spell) continue;
    const id = ev.spell.id;
    if (ev.type === "SPELL_CAST_START") {
      casting.set(id, ev.t);
    } else if (ev.type === "SPELL_CAST_SUCCESS") {
      const start = casting.has(id) ? casting.get(id) : ev.t;
      casting.delete(id);
      const channel = ctx.cls && ctx.cls.channelById.get(id);
      const end = channel ? channelEnd(ctx, ev, channel) : ev.t;
      busy.push([start, Math.max(end, start + GCD)]);
    } else if (ev.type === "SPELL_CAST_FAILED" && casting.has(id)) {
      busy.push([casting.get(id), ev.t]);
      casting.delete(id);
    }
  }
  return busy;
}

function describeGaps(ctx, idle) {
  return idle
    .filter(([a, b]) => b - a >= C.GAP_SECONDS)
    .sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))
    .slice(0, C.MAX_GAPS_LISTED)
    .sort((x, y) => x[0] - y[0])
    .map(([a, b]) => `${fmt.seconds(b - a)} ${fmt.at(ctx.offset(a))}`);
}

function run(ctx) {
  const { fight } = ctx;
  const busyAll = clip(union(busyIntervals(ctx)), fight.start, fight.end);
  if (busyAll.length === 0) return { findings: [], stats: {} };
  const from = busyAll[0][0];
  const aliveTime = covered(subtract([[from, fight.end]], ctx.dead));
  if (aliveTime <= 0) return { findings: [], stats: {} };
  const busy = subtract(busyAll, ctx.dead);
  const pct = (100 * covered(busy)) / aliveTime;
  const idle = subtract(gaps(busy, from, fight.end), ctx.dead);
  const listed = describeGaps(ctx, idle);
  const kind = levelAbove(pct, C.BAD_PERCENT, C.WARN_PERCENT);
  const parts = [];
  const opening = ctx.offset(from);
  if (opening >= C.GAP_SECONDS) parts.push(`Empezaste ${fmt.at(opening)} del pull (esa espera no cuenta).`);
  if (listed.length) parts.push(`Ratos más largos sin lanzar nada: ${listed.join("; ")}.`);
  if (kind !== "good" && ctx.cls) parts.push(ctx.cls.advice.activity);
  return {
    findings: [finding(kind, `Lanzando hechizos el ${fmt.percent(pct)} del tiempo`, parts.join(" "))],
    stats: { activePercent: pct, idleSeconds: covered(idle), openingSeconds: opening },
  };
}

module.exports = { id: "activity", applies: () => true, run, busyIntervals };
