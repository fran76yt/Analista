/*
Listas de acciones de SimulationCraft
=====================================

Una rotación de SimulationCraft (APL, "action priority list") es texto así:

  actions.precombat=summon_pet
  actions=call_action_list,name=aoe,if=active_enemies>3
  actions+=/agony,if=remains<5
  actions+=/shadow_bolt
  actions.aoe=seed_of_corruption

"actions=" empieza la lista principal; "actions.<nombre>=" otra lista;
"+=" añade a la que había. Una línea puede traer varias acciones separadas
por "/". Cada acción es un nombre y sus opciones separadas por comas
(if=..., name=..., target_if=...).

Lo demás que trae un perfil de SimulationCraft (equipo, talentos, "#"
comentarios) se ignora. Si el texto no tiene ninguna línea "actions", se
toma cada línea que parezca una acción ("agony,if=...") como de la lista
principal: es lo que queda al copiar solo la lista.
*/

const MAIN = "default";
const ACTIONS_LINE = /^actions(?:\.([A-Za-z0-9_]+))?\s*(\+?=)\s*\/?(.*)$/;
const BARE_ACTION = /^[a-z_][a-z0-9_]*(?:,.*)?$/i;

// "agony,if=remains<5,target_if=min:remains" -> { name, options, raw }
function parseAction(raw) {
  const [name, ...rest] = raw.split(",");
  const options = {};
  for (const part of rest) {
    const eq = part.indexOf("=");
    if (eq < 0) options[part.trim()] = "";
    else options[part.slice(0, eq).trim()] = part.slice(eq + 1).trim();
  }
  return { name: name.trim(), options, raw: raw.trim() };
}

const splitActions = (value) => value.split("/").map((s) => s.trim()).filter(Boolean).map(parseAction);

function cleanLines(text) {
  return String(text || "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
}

// Map(nombre de la lista -> [acciones]); la principal se llama "default".
function parseApl(text) {
  const lines = cleanLines(text);
  const lists = new Map();
  const withPrefix = lines.filter((l) => ACTIONS_LINE.test(l));
  if (withPrefix.length === 0) {
    lists.set(MAIN, lines.filter((l) => BARE_ACTION.test(l)).flatMap(splitActions));
    return lists;
  }
  for (const line of withPrefix) {
    const [, name = MAIN, op, value] = line.match(ACTIONS_LINE);
    if (op === "=" || !lists.has(name)) lists.set(name, []);
    lists.get(name).push(...splitActions(value));
  }
  return lists;
}

module.exports = { parseApl, parseAction, MAIN };
