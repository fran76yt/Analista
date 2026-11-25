/*
Importar una lista de SimulationCraft
=====================================

Convierte una lista de acciones de SimulationCraft (apl.js) en la lista de
prioridades ("priority") de una rotación de Analista, usando los hechizos y
efectos que esa rotación ya tiene (names.js). No toca nada más: los
hechizos, sus IDs y duraciones son de Forever y no vienen en la lista.

Qué se hace con cada acción, de arriba abajo:

  * un hechizo de la rotación con condiciones traducibles: una regla (o
    varias seguidas si la condición tiene "o", ver logic.js);
  * un hechizo que la rotación no tiene, o condiciones que no se pueden
    traducir: la regla se crea desactivada ("off") con el motivo en "note",
    para que se vea y se pueda arreglar en el editor;
  * call_action_list / run_action_list: se meten ahí mismo las acciones de
    esa lista, con su condición. Las de varios enemigos se descartan solas
    (ver values.js);
  * lo que no es un hechizo (auto_attack, potion, use_items...) y lo que
    nunca se cumple contra un jefe solo: se omite.

La lista de antes de la pelea (precombat) no se importa: Analista juzga las
pulsaciones durante la pelea.

Devuelve { priority, lines }: las reglas y, por cada acción de la lista
original, qué se ha hecho con ella (para enseñarlo antes de usarla).
*/

const { parseApl, MAIN } = require("./apl");
const { parseExpression, SimcError } = require("./expr");
const { convertNode } = require("./convert");
const { nameIndex } = require("./names");
const L = require("./logic");
const { NEEDS_DURATION } = require("../rotation/conditions");
const { describeRule } = require("../rotation/describe");

const NOT_SPELLS = new Set([
  "auto_attack", "auto_shot", "use_items", "use_item", "potion", "flask", "food", "augmentation",
  "snapshot_stats", "summon_pet", "wait", "wait_for_cooldown", "pool_resource", "cancel_buff",
  "invoke_external_buff", "variable", "cancel_action", "sequence", "strict_sequence",
  "retarget_auto_attack", "start_moving", "stop_moving", "arcane_torrent", "berserking",
  "blood_fury", "fireblood", "ancestral_call", "bag_of_tricks", "lights_judgment",
]);
const LIST_CALLS = new Set(["call_action_list", "run_action_list"]);
// Opciones que no cambian qué tocaba contra un jefe solo.
const HARMLESS_OPTIONS = new Set(["if", "name", "target_if", "cycle_targets", "max_cycle_targets", "line_cd",
  "chain", "early_chain_if", "interrupt", "interrupt_if", "interrupt_immediate", "interrupt_global",
  "use_off_gcd", "use_while_casting", "only_cwc", "precast_time", "sync", "slot", "effect_name", "moving"]);
const MAX_DEPTH = 5;
const SOURCE = "SimulationCraft";

class ImportError extends Error {}

// La condición de una acción como fórmula; lo que no se lee queda sin traducir.
function conditionOf(action, ctx) {
  const text = action.options.if;
  if (!text) return L.TRUE();
  try {
    return convertNode(parseExpression(text), false, ctx);
  } catch (err) {
    if (err instanceof L.TooComplex) return L.unsupported(text, "demasiadas combinaciones de \"o\"");
    if (err instanceof SimcError) return L.unsupported(text, err.message);
    throw err;
  }
}

// Un grupo de literales como "when" de una regla, o los motivos de que no se pueda.
function toWhen(group) {
  const when = {};
  const problems = [];
  for (const lit of group) {
    if (lit.unsupported) {
      problems.push(lit.reason ? `${lit.unsupported} (${lit.reason})` : lit.unsupported);
      continue;
    }
    const before = when[lit.cond];
    if (before === undefined) when[lit.cond] = lit.value;
    else if (lit.cond.endsWith("Below")) when[lit.cond] = Math.min(before, lit.value);
    else if (lit.cond.endsWith("Above")) when[lit.cond] = Math.max(before, lit.value);
    else if (before !== lit.value) problems.push(`dos condiciones "${lit.cond}" distintas a la vez`);
  }
  return { when, problems };
}

function ruleFrom(raw, action, castKey, group) {
  const { when, problems } = toWhen(group);
  const rule = { cast: castKey || action.name };
  if (Object.keys(when).length) rule.when = when;
  const notes = [`${SOURCE}: ${action.raw}`];
  if (!castKey) notes.push("el hechizo no está en la rotación: elige uno o añádelo en Hechizos");
  const spell = castKey && raw.spells[castKey];
  if (spell && !spell.duration && NEEDS_DURATION.some((c) => c in when)) notes.push("mira su efecto en el jefe, pero el hechizo no tiene duración");
  if (problems.length) notes.push(`no se entiende: ${problems.join("; ")}`);
  if (notes.length > 1) rule.off = true;
  rule.why = `Según ${SOURCE}: ${describeRule(raw, rule)}.`;
  rule.note = notes.join(" · ");
  return rule;
}

// "1 regla", "2 reglas", "regla desactivada: revísala"...
function summary(rules) {
  const off = rules.filter((r) => r.off).length;
  const count = rules.length === 1 ? "1 regla" : `${rules.length} reglas`;
  if (off === 0) return count;
  if (rules.length === 1) return "regla desactivada: revísala";
  return `${count}, ${off} desactivada${off === 1 ? "" : "s"}: revísalas`;
}

function context(raw, names, castKey) {
  return {
    names,
    cast: castKey,
    duration: (key) => (raw.spells[key] && raw.spells[key].duration) || 0,
  };
}

function importApl(text, raw) {
  const lists = parseApl(text);
  const main = lists.get(MAIN);
  if (!main || main.length === 0) throw new ImportError('no hay ninguna lista "actions=..." (ni líneas como "agony,if=...")');
  const names = nameIndex(raw);
  const priority = [];
  const lines = [];
  const note = (action, result) => lines.push({ simc: action.raw, result });

  // Devuelve true si una run_action_list que siempre se cumple corta lo de después.
  function expand(listName, guard, depth) {
    for (const action of lists.get(listName) || []) {
      const castKey = names.spell(action.name);
      const condition = L.and(guard, conditionOf(action, context(raw, names, castKey)));
      if (LIST_CALLS.has(action.name)) {
        const target = action.options.name;
        if (!lists.has(target)) { note(action, `se omite: no está la lista "${target}"`); continue; }
        if (depth >= MAX_DEPTH) { note(action, "se omite: demasiadas listas una dentro de otra"); continue; }
        if (L.isFalse(condition)) { note(action, "se omite: es para varios enemigos"); continue; }
        note(action, `se mete aquí la lista "${target}"`);
        if (expand(target, condition, depth + 1)) return true;
        if (action.name === "run_action_list" && L.isTrue(condition)) return true;
        continue;
      }
      if (NOT_SPELLS.has(action.name)) { note(action, "se omite: no es un hechizo"); continue; }
      if (L.isFalse(condition)) { note(action, "se omite: nunca se cumple contra un jefe solo"); continue; }
      const rules = condition.map((group) => ruleFrom(raw, action, castKey, group));
      const ignored = Object.keys(action.options).filter((o) => !HARMLESS_OPTIONS.has(o) || (o === "moving" && action.options[o] === "1"));
      if (ignored.length) for (const r of rules) r.note += ` · se ignora: ${ignored.join(", ")}`;
      priority.push(...rules);
      note(action, summary(rules));
    }
    return false;
  }

  expand(MAIN, L.TRUE(), 0);
  if (priority.length === 0) throw new ImportError("ninguna acción de la lista es un hechizo que se pueda usar contra un jefe solo");
  return { priority, lines };
}

module.exports = { importApl, ImportError };
