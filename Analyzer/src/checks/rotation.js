/*
Rotación
========

Compara cada pulsación con lo que tocaba según la rotación de la clase
(Rotations/*.json, ver rotation/). Es lo que haría el asistente de un botón
de retail, pero mirando atrás: en cada momento en que decidiste qué lanzar,
qué habría elegido la lista de prioridades con lo que había en ese momento.

Qué cuenta como una decisión:

  * un hechizo con tiempo de lanzamiento, cuando empiezas a lanzarlo
    (SPELL_CAST_START): ahí es cuando eliges; si luego no llega a salir o
    va a otro objetivo, no se cuenta;
  * un instantáneo o canalizado, cuando sale;
  * la varita y lo que se repite solo ("auto"): el primer disparo. Los
    siguientes no son decisiones, pero si mientras disparas tocaba otra cosa
    (se cayó un DoT), seguir disparando cuenta como un fallo, una vez por
    tanda.

No se juzgan los hechizos que no están en la rotación (piedras de salud,
pociones, invocar demonio...), los que van a otro objetivo que no es el
jefe, ni los momentos en que ninguna regla se cumple.

Se deja un margen de reacción (REACTION_SECONDS): un fallo solo cuenta si
lo que tocaba ya tocaba ese tiempo antes. Si la situación acaba de cambiar
(un DoT que cae justo cuando ya estabas lanzando otra cosa), no es un fallo:
nadie reacciona en el mismo instante.

El resultado: el porcentaje de aciertos y los fallos que más se repiten,
con el momento de cada uno y el porqué de la regla que tocaba.
*/

const { CHECKS } = require("../config");
const { finding, levelAbove } = require("../util/finding");
const { createState } = require("../rotation/state");
const { expectedRule, acceptable, knownSpellKeys } = require("../rotation/decide");
const fmt = require("../util/format");

const C = CHECKS.ROTATION;

// Si la pulsación va a un objetivo que no se juzga (un esbirro).
function otherTarget(ctx, ev) {
  const g = ev.dst && ev.dst.guid;
  return !!g && g !== ctx.fight.bossGuid && g !== ctx.player.guid;
}

// Qué tocaba en el momento t y si lanzar actualKey estaba bien.
function judgeAt(rotation, state, known, t, actualKey) {
  const snapshot = state.at(t);
  const rule = expectedRule(rotation, snapshot, known);
  return rule ? { rule, ok: acceptable(rotation, snapshot, known, rule, actualKey) } : null;
}

function decide(ctx, rotation, state, known, ev, actualKey) {
  const now = judgeAt(rotation, state, known, ev.t, actualKey);
  if (!now) return null;
  let correct = now.ok;
  if (!correct) {
    const before = judgeAt(rotation, state, known, ev.t - C.REACTION_SECONDS, actualKey);
    correct = !before || before.rule !== now.rule;
  }
  return { t: ev.t, actual: actualKey, expected: now.rule.cast, why: now.rule.why, correct };
}

// Recorre la pelea y devuelve las decisiones juzgadas.
function collectDecisions(ctx, rotation) {
  const state = createState({ fight: ctx.fight, player: ctx.player, rotation, talents: ctx.talents });
  const known = knownSpellKeys(rotation, ctx.usedInRun);
  const decisions = [];
  const pending = new Map();   // ID del hechizo -> decisión tomada al empezar a lanzarlo
  let autoRun = null;          // tanda de la varita: { key, flagged: Set de lo que tocaba }

  for (const ev of ctx.fight.events) {
    const actualKey = ev.spell && ctx.own(ev) ? rotation.spellById.get(ev.spell.id) : undefined;
    if (actualKey && ev.type === "SPELL_CAST_START") {
      pending.set(ev.spell.id, decide(ctx, rotation, state, known, ev, actualKey));
    } else if (actualKey && ev.type === "SPELL_CAST_FAILED") {
      pending.delete(ev.spell.id);
    } else if (actualKey && ev.type === "SPELL_CAST_SUCCESS") {
      const started = pending.has(ev.spell.id);
      let d = started ? pending.get(ev.spell.id) : null;
      pending.delete(ev.spell.id);
      const spell = rotation.spells.get(actualKey);
      const continuing = spell.auto && autoRun && autoRun.key === actualKey;
      if (!started && !otherTarget(ctx, ev)) d = decide(ctx, rotation, state, known, ev, actualKey);
      if (otherTarget(ctx, ev)) d = null;
      if (continuing) {
        // Seguir disparando: solo es fallo si tocaba otra cosa (una vez por tanda).
        if (d && !d.correct && !autoRun.flagged.has(d.expected)) {
          autoRun.flagged.add(d.expected);
          decisions.push(d);
        }
      } else if (d) {
        decisions.push(d);
      }
      autoRun = spell.auto ? (continuing ? autoRun : { key: actualKey, flagged: new Set() }) : null;
    }
    state.apply(ev);
  }
  return decisions;
}

// Fallos agrupados por "lanzaste X cuando tocaba Y", de más a menos veces.
function groupMistakes(decisions) {
  const groups = new Map();
  for (const d of decisions) {
    if (d.correct) continue;
    const key = d.actual + ">" + d.expected;
    const g = groups.get(key) || { actual: d.actual, expected: d.expected, why: d.why, times: [] };
    g.times.push(d.t);
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => b.times.length - a.times.length);
}

function mistakeFinding(ctx, rotation, g) {
  const name = (key) => rotation.spells.get(key).name;
  const n = g.times.length;
  const when = g.times.slice(0, C.EXAMPLES).map((t) => fmt.at(ctx.offset(t)).replace(/^a los /, "")).join(", ");
  const more = n > C.EXAMPLES ? "..." : "";
  const why = g.why ? `${g.why} ` : "";
  return finding("warn", `${n} ${n === 1 ? "vez" : "veces"} ${name(g.actual)} cuando tocaba ${name(g.expected)}`,
    `${why}Fue a los ${when}${more}.`);
}

function run(ctx) {
  const rotation = ctx.rotation;
  const decisions = collectDecisions(ctx, rotation);
  if (decisions.length < C.MIN_DECISIONS) return { findings: [], stats: {} };
  const correct = decisions.filter((d) => d.correct).length;
  const accuracy = (100 * correct) / decisions.length;
  const kind = levelAbove(accuracy, C.BAD_PERCENT, C.WARN_PERCENT);
  const groups = groupMistakes(decisions);
  const summary = finding(kind, `Rotación: ${fmt.percent(accuracy)} de aciertos`,
    `${correct} de ${decisions.length} decisiones fueron lo que tocaba según la rotación "${rotation.name}" (Rotations/${rotation.file}).`);
  return {
    findings: [summary, ...groups.slice(0, C.TOP_MISTAKES).map((g) => mistakeFinding(ctx, rotation, g))],
    stats: {
      rotation: {
        name: rotation.name, accuracy, decisions: decisions.length, correct,
        mistakes: groups.slice(0, C.TOP_MISTAKES).map((g) => mistakeFinding(ctx, rotation, g).title),
      },
    },
  };
}

function applies(ctx) {
  return !!(ctx.rotation && ctx.fight.bossGuid && ctx.fight.duration >= CHECKS.MIN_FIGHT_SECONDS);
}

module.exports = { id: "rotation", applies, run, collectDecisions };
