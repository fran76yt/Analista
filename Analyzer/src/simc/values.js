/*
Qué significa cada nombre de SimulationCraft
============================================

Los nombres de las expresiones (mana.pct, dot.agony.remains, buff.x.up...)
se traducen a lo que Analista sabe mirar en el registro. Lo que no tiene
equivalente se queda sin traducir y la regla se desactiva con el motivo.

Algunos nombres se dan por valores fijos, porque lo que juzga Analista es la
pelea contra un jefe solo: hay un único enemigo (active_enemies = 1) y no
vienen esbirros (raid_event.adds). Así las listas de varios enemigos se
descartan solas y las de un objetivo quedan.

Tipos de valor que devuelve value():

  { const: n }                       un número fijo
  { kind: "mana" | "health" | "targetHealth" | "ttd" | "level" }
  { kind: "remains" }                lo que le queda al efecto del hechizo
                                     de la regla sobre el jefe
  { kind: "aura", aura }             un efecto tuyo (buff), por su clave
  { reason: "..." }                  no se puede traducir, y por qué
*/

const NO_ADDS_SOON = 9999;

const CONSTANTS = {
  active_enemies: 1,
  desired_targets: 1,
  "raid_event.adds.exists": 0,
  "raid_event.adds.up": 0,
  "raid_event.adds.in": NO_ADDS_SOON,
};

const SIMPLE = {
  "mana.pct": "mana", "mana.percent": "mana",
  "health.pct": "health", "health.percent": "health",
  "target.health.pct": "targetHealth", "target.health.percent": "targetHealth",
  "target.time_to_die": "ttd", time_to_die: "ttd", fight_remains: "ttd", "target.fight_remains": "ttd",
  level: "level",
};

const SELF_DOT = new Set(["remains", "dot.remains", "debuff.remains"]);
const DOT_PREFIX = /^(?:dot|debuff)\.([a-z0-9_]+)\.([a-z_]+)$/;
const BUFF = /^buff\.([a-z0-9_]+)\.([a-z_]+)$/;
const COOLDOWN = /^cooldown\.([a-z0-9_]+)\.([a-z_]+)$/;
const TALENT = /^talent\.([a-z0-9_]+)(?:\.(?:enabled|rank))?$/;

// Para el efecto de un hechizo nombrado: tiene que ser el de la regla (las
// condiciones de Analista sobre efectos del jefe miran siempre ese).
function dotOf(name, ctx) {
  const key = ctx.names.spell(name);
  if (key && key === ctx.cast) return { self: true };
  return { reason: key ? `mira el efecto de otro hechizo (${name})` : `hechizo que no está en la rotación (${name})` };
}

// Nombre -> lo que mide (para comparaciones: mana.pct<20).
function value(name, ctx) {
  if (name in CONSTANTS) return { const: CONSTANTS[name] };
  if (/^spell_targets(\.|$)/.test(name)) return { const: 1 };
  if (SIMPLE[name]) return { kind: SIMPLE[name] };
  if (SELF_DOT.has(name)) return { kind: "remains" };
  const dot = name.match(DOT_PREFIX);
  if (dot && dot[2] === "remains") {
    const d = dotOf(dot[1], ctx);
    return d.self ? { kind: "remains" } : { reason: d.reason };
  }
  const buff = name.match(BUFF);
  if (buff && ["up", "react", "stack", "remains"].includes(buff[2])) {
    const aura = ctx.names.aura(buff[1]);
    return aura ? { kind: "aura", aura } : { reason: `efecto que no está en la rotación (${buff[1]})` };
  }
  if (/^talent\./.test(name)) return { reason: "compara el rango de un talento" };
  if (/^variable\./.test(name)) return { reason: "usa una variable de SimulationCraft" };
  return { reason: "no hay nada equivalente" };
}

const PRESENT = { yes: { cond: "missing", value: false }, no: { cond: "missing", value: true } };
const ABSENT = { yes: PRESENT.no, no: PRESENT.yes };
const SELF_FLAG = /^(?:(?:dot|debuff)\.)?(ticking|refreshable)$/;

// Propiedad sí/no del efecto del hechizo de la regla sobre el jefe.
function dotFlag(prop, ctx) {
  if (prop === "ticking" || prop === "up" || prop === "remains") return PRESENT;
  if (prop === "down") return ABSENT;
  if (prop === "refreshable") return refreshable(ctx);
  return { reason: `no hay nada equivalente a "${prop}"` };
}

// Propiedad sí/no de un efecto tuyo (buff.x.up, buff.x.down...).
function buffFlag(simcName, prop, ctx) {
  const aura = ctx.names.aura(simcName);
  if (!aura) return { reason: `efecto que no está en la rotación (${simcName})` };
  const has = { cond: "buff", value: aura };
  const hasNot = { cond: "noBuff", value: aura };
  if (["up", "react", "stack", "remains"].includes(prop)) return { yes: has, no: hasNot };
  if (prop === "down") return { yes: hasNot, no: has };
  return { reason: `no hay nada equivalente a "${prop}"` };
}

// talent.x / talent.x.enabled: si tienes ese talento de la rotación.
function talentFlag(simcName, ctx) {
  const talent = ctx.names.talent(simcName);
  if (!talent) return { reason: `talento que no está en la rotación (${simcName})` };
  return { yes: { cond: "talent", value: talent }, no: { cond: "noTalent", value: talent } };
}

// Nombre usado como sí/no (ticking, buff.x.up, refreshable...): devuelve el
// literal cuando es verdad (yes) y cuando no (no), un valor fijo o { reason }.
function flag(name, ctx) {
  const buff = name.match(BUFF);
  if (buff) return buffFlag(buff[1], buff[2], ctx);
  const dot = name.match(DOT_PREFIX);
  if (dot) {
    const d = dotOf(dot[1], ctx);
    return d.self ? dotFlag(dot[2], ctx) : { reason: d.reason };
  }
  const self = name.match(SELF_FLAG);
  if (self) return dotFlag(self[1], ctx);
  const talent = name.match(TALENT);
  if (talent) return talentFlag(talent[1], ctx);
  const cd = name.match(COOLDOWN);
  if (cd && ["ready", "up"].includes(cd[2]) && ctx.names.spell(cd[1]) === ctx.cast) {
    // Que esté listo ya lo mira siempre Analista ("cooldown" del hechizo).
    return { const: true };
  }
  const v = value(name, ctx);
  if ("const" in v) return { const: v.const !== 0 };
  return { reason: v.reason || "no hay nada equivalente" };
}

// "refreshable" en SimulationCraft: le queda menos del 30 % de lo que dura.
const PANDEMIC = 0.3;
function refreshable(ctx) {
  const duration = ctx.duration(ctx.cast);
  if (!duration) return { reason: "su hechizo no tiene duración en la rotación" };
  const seconds = Math.round(duration * PANDEMIC * 10) / 10;
  return { yes: { cond: "remainsBelow", value: seconds }, no: { cond: "remainsAbove", value: seconds } };
}

module.exports = { value, flag, CONSTANTS };
