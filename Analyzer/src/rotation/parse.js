/*
Leer y comprobar un archivo de rotación
=======================================

Los archivos de Rotations/ son JSON con comentarios de línea (//), para que
se puedan explicar. Una regla con "off": true está desactivada: se guarda
(el editor la enseña en gris, el importador de SimulationCraft deja así lo
que no entiende) pero no se usa ni se comprueba, salvo que sea un objeto. Como los edita gente,
se comprueba todo y los errores dicen dónde están en palabras: "regla 3: la
condición 'manaBajo' no existe". Una rotación con errores no se usa (sería
peor juzgar con una rotación mal escrita que no juzgar).

Devuelve la rotación lista para usar:

  { name, class, patch, file,
    spells: Map(clave -> { key, name, ids, duration, durationById, cooldown, auto }),
    auras:  Map(clave -> { key, name, ids }),
    talents: Map(clave -> { key, name, ids }),   IDs del hechizo del talento
    rules:  [ { cast, when, why, group } ],   solo las activas
    spellById: Map(ID -> clave), auraById: Map(ID -> clave) }
*/

const { CONDITIONS, NEEDS_DURATION } = require("./conditions");

class RotationError extends Error {}

// Quita las líneas de comentario (las que empiezan por //, con espacios
// delante). No se buscan // a mitad de línea: podrían ir dentro de un texto.
function stripComments(text) {
  return text.split(/\r?\n/).map((l) => (/^\s*\/\//.test(l) ? "" : l)).join("\n");
}

function fail(file, message) {
  throw new RotationError(`${file}: ${message}`);
}

function isIdList(v) {
  return Array.isArray(v) && v.length > 0 && v.every((id) => Number.isInteger(id) && id > 0);
}

// Nombres de SimulationCraft ("simc"): opcionales, para el importador.
function checkSimcNames(file, what, value) {
  if (value === undefined) return;
  if (!Array.isArray(value) || !value.every((n) => typeof n === "string" && n.length > 0)) {
    fail(file, `"simc" de ${what} tiene que ser una lista de nombres`);
  }
}

function readSpells(file, raw) {
  if (!raw || typeof raw !== "object") fail(file, 'falta "spells" (los hechizos de la rotación)');
  const spells = new Map();
  for (const [key, s] of Object.entries(raw)) {
    if (!s || typeof s.name !== "string") fail(file, `el hechizo "${key}" no tiene "name"`);
    if (!isIdList(s.ids)) fail(file, `el hechizo "${key}" necesita "ids": una lista de números`);
    for (const field of ["duration", "cooldown"]) {
      if (s[field] !== undefined && !(typeof s[field] === "number" && s[field] >= 0)) fail(file, `"${field}" de "${key}" tiene que ser un número de segundos`);
    }
    checkSimcNames(file, `"${key}"`, s.simc);
    const durationById = new Map(Object.entries(s.durationById || {}).map(([id, d]) => [Number(id), d]));
    spells.set(key, { key, name: s.name, ids: s.ids, duration: s.duration || 0, durationById, cooldown: s.cooldown || 0, auto: !!s.auto });
  }
  return spells;
}

// "auras" y "talents" tienen la misma forma: nombre, IDs y, si se quiere,
// nombres de SimulationCraft.
const NAMED_SECTIONS = {
  auras: { noun: "el efecto", of: "del efecto" },
  talents: { noun: "el talento", of: "del talento" },
};

function readNamed(file, section, raw) {
  const { noun } = NAMED_SECTIONS[section];
  const entries = new Map();
  for (const [key, a] of Object.entries(raw || {})) {
    if (!a || typeof a.name !== "string" || !isIdList(a.ids)) fail(file, `${noun} "${key}" de "${section}" necesita "name" e "ids"`);
    checkSimcNames(file, `${noun} "${key}"`, a.simc);
    entries.set(key, { key, name: a.name, ids: a.ids });
  }
  return entries;
}

// Las condiciones de tipo "aura" o "talent" nombran una entrada de esa sección.
const SECTION_OF_TYPE = { aura: "auras", talent: "talents" };

function checkCondition(file, where, named, name, value) {
  const cond = CONDITIONS[name];
  if (!cond) fail(file, `${where}: la condición "${name}" no existe (valen: ${Object.keys(CONDITIONS).join(", ")})`);
  if (cond.type === "number" && typeof value !== "number") fail(file, `${where}: "${name}" tiene que ser un número`);
  if (cond.type === "boolean" && typeof value !== "boolean") fail(file, `${where}: "${name}" tiene que ser true o false`);
  const section = SECTION_OF_TYPE[cond.type];
  if (section && !named[section].has(value)) {
    fail(file, `${where}: "${name}" habla ${NAMED_SECTIONS[section].of} "${value}", que no está en "${section}"`);
  }
}

function readRule(file, where, r, spells, named) {
  if (!spells.has(r.cast)) fail(file, `${where}: "cast" tiene que ser uno de los hechizos de "spells" (ahora es "${r.cast}")`);
  if (r.when !== undefined && (!r.when || typeof r.when !== "object" || Array.isArray(r.when))) fail(file, `${where}: "when" tiene que ser un objeto con condiciones`);
  for (const [name, value] of Object.entries(r.when || {})) checkCondition(file, where, named, name, value);
  const needsDuration = NEEDS_DURATION.some((name) => r.when && name in r.when);
  if (needsDuration && !spells.get(r.cast).duration) fail(file, `${where}: para mirar si "${r.cast}" está puesto, su hechizo necesita "duration"`);
  if (r.group !== undefined && typeof r.group !== "string") fail(file, `${where}: "group" tiene que ser un texto`);
  return { cast: r.cast, when: r.when || {}, why: r.why || "", group: r.group || null };
}

// La numeración de los errores cuenta también las desactivadas: es la que
// se ve en el archivo y en el editor.
function readRules(file, raw, spells, named) {
  if (!Array.isArray(raw) || raw.length === 0) fail(file, 'falta "priority" (la lista de reglas)');
  const rules = [];
  raw.forEach((r, i) => {
    const where = `regla ${i + 1}`;
    if (!r || typeof r !== "object" || Array.isArray(r)) fail(file, `${where}: tiene que ser un objeto { "cast": ... }`);
    if (r.off === true) return;
    rules.push(readRule(file, where, r, spells, named));
  });
  if (rules.length === 0) fail(file, "todas las reglas están desactivadas");
  return rules;
}

function indexIds(map) {
  const byId = new Map();
  for (const [key, entry] of map) for (const id of entry.ids) byId.set(id, key);
  return byId;
}

// La rotación ya leída como objeto (el editor la manda así para comprobarla).
function buildRotation(raw, file) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) fail(file, "no es un objeto JSON { ... }");
  if (typeof raw.name !== "string" || typeof raw.class !== "string") fail(file, 'faltan "name" o "class"');
  const spells = readSpells(file, raw.spells);
  const auras = readNamed(file, "auras", raw.auras);
  const talents = readNamed(file, "talents", raw.talents);
  const rules = readRules(file, raw.priority, spells, { auras, talents });
  return {
    name: raw.name, class: raw.class, patch: raw.patch || "", file,
    spells, auras, talents, rules, spellById: indexIds(spells), auraById: indexIds(auras),
  };
}

// El objeto tal cual está en el archivo, sin comprobar.
function readRaw(text, file) {
  try {
    return JSON.parse(stripComments(text));
  } catch (err) {
    return fail(file, `no es un JSON válido (${err.message})`);
  }
}

function parseRotation(text, file) {
  return buildRotation(readRaw(text, file), file);
}

module.exports = { parseRotation, buildRotation, readRaw, stripComments, RotationError };
