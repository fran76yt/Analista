/*
DoTs y maldiciones sobre el jefe
================================

Qué parte de la pelea tuvo el jefe puesto cada efecto que la clase debe
mantener (dots en los datos de la clase). Solo se juzgan los que el
personaje usó en algún momento de la visita: así no se le pide un hechizo
que no lleva.

Cada efecto se sigue con sus auras: SPELL_AURA_APPLIED abre un tramo,
SPELL_AURA_REMOVED lo cierra (REFRESH lo deja como está). Si se quita uno que
no se vio poner, es que ya estaba antes de empezar la pelea. Se mide hasta
que muere el jefe: después ya no queda nada puesto, aunque el combate siga
abierto un momento.

El nombre que se enseña es el del registro, que viene en el idioma del
juego; el de los datos de la clase solo se usa si el registro no lo trae.
*/

const { CHECKS } = require("../config");
const { finding, levelAbove } = require("../util/finding");
const { covered } = require("../util/intervals");
const fmt = require("../util/format");

const C = CHECKS.UPTIME;

// Hasta cuándo se mide: la muerte del jefe o, si no murió, el final.
function windowEnd(fight) {
  return fight.bossDeath && fight.bossDeath < fight.end ? fight.bossDeath : fight.end;
}

// Nombre del hechizo tal y como lo escribe el registro.
function spellName(ctx, dot) {
  const ids = new Set(dot.ids);
  for (const fight of ctx.run.fights) {
    const ev = fight.events.find((e) => e.spell && ids.has(e.spell.id) && ctx.own(e));
    if (ev && ev.spell.name) return ev.spell.name;
  }
  return dot.name;
}

// Tramos [inicio, fin] en que el jefe tuvo puesto el efecto del personaje.
function uptimeIntervals(ctx, dot) {
  const { fight } = ctx;
  const end = windowEnd(fight);
  const ids = new Set(dot.ids);
  const out = [];
  let since = null;
  for (const ev of fight.events) {
    if (!ctx.own(ev) || !ev.spell || !ids.has(ev.spell.id) || ev.dst.guid !== fight.bossGuid) continue;
    if (ev.type === "SPELL_AURA_APPLIED") {
      if (since === null) since = ev.t;
    } else if (ev.type === "SPELL_AURA_REMOVED") {
      out.push([since === null ? fight.start : since, Math.min(ev.t, end)]);
      since = null;
    }
  }
  if (since !== null) out.push([since, end]);
  return out.filter(([a, b]) => b > a);
}

function usedInRun(ctx, dot) {
  return dot.ids.some((id) => ctx.usedInRun.has(id));
}

// De dónde sale el tiempo sin el efecto: al empezar, entre medias (cada vez
// que se cayó) y al final.
function missingParts(ctx, spans) {
  const { fight } = ctx;
  const atStart = spans[0][0] - fight.start;
  const atEnd = windowEnd(fight) - spans[spans.length - 1][1];
  const drops = spans.length - 1;
  const between = spans.slice(1).reduce((s, sp, i) => s + (sp[0] - spans[i][1]), 0);
  const parts = [];
  if (atStart > C.LATE_START_SECONDS) parts.push(`La primera vez, ${fmt.at(atStart)}.`);
  if (drops > 0) parts.push(`Se cayó ${drops} ${drops === 1 ? "vez" : "veces"} (${fmt.seconds(between)} sin el efecto).`);
  if (atEnd >= 1) parts.push(`Los últimos ${fmt.seconds(atEnd)} el jefe no lo tenía.`);
  return parts;
}

// El consejo de la clase va solo en el primer efecto que falla de la pelea:
// repetido en cada uno no dice nada nuevo.
function judge(ctx, dot, withAdvice) {
  const name = spellName(ctx, dot);
  const spans = uptimeIntervals(ctx, dot);
  if (spans.length === 0) {
    const detail = ["Lo usaste con otros jefes de esta visita, pero con este no."];
    if (withAdvice) detail.push(ctx.cls.advice.dots);
    return { finding: finding("bad", `${name}: ni una vez en este jefe`, detail.join(" ")), uptime: 0 };
  }
  const span = windowEnd(ctx.fight) - ctx.fight.start;
  const uptime = (100 * covered(spans)) / span;
  const parts = missingParts(ctx, spans);
  const kind = levelAbove(uptime, C.BAD_PERCENT, C.WARN_PERCENT);
  if (kind !== "good" && withAdvice) parts.push(ctx.cls.advice.dots);
  return { finding: finding(kind, `${name} sobre el jefe el ${fmt.percent(uptime)} del tiempo`, parts.join(" ")), uptime };
}

function run(ctx) {
  const findings = [];
  const uptime = {};
  let advised = false;
  for (const dot of ctx.cls.dots) {
    if (!usedInRun(ctx, dot)) continue;
    const result = judge(ctx, dot, !advised);
    if (result.finding.kind !== "good") advised = true;
    findings.push(result.finding);
    uptime[dot.key] = result.uptime;
  }
  return { findings, stats: { uptime } };
}

function applies(ctx) {
  return !!(ctx.cls && ctx.cls.dots && ctx.fight.bossGuid && ctx.fight.duration >= CHECKS.MIN_FIGHT_SECONDS);
}

module.exports = { id: "dots", applies, run, uptimeIntervals };
