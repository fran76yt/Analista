/*
Leer un evento del registro
===========================

Convierte los campos de una línea (ver fields.js) en un objeto con nombre
para cada cosa, así el resto del analizador no tiene que saber en qué
posición va cada dato.

Los eventos de combate tienen tres partes:

  1. Base, igual en todos: quién lo hace y a quién (GUID, nombre y marcas).
  2. Prefijo, según cómo se hace: SWING_ (cuerpo a cuerpo, sin hechizo),
     SPELL_ / RANGE_ / SPELL_PERIODIC_ (hechizo: ID, nombre y escuela),
     ENVIRONMENTAL_ (caídas, lava...).
  3. Sufijo, según qué pasa: _DAMAGE, _MISSED, _HEAL, _AURA_APPLIED...

Con el registro avanzado, los eventos de daño, curación, energía y
lanzamiento llevan además, entre el prefijo y el sufijo, el estado de la
unidad de la que habla la línea (infoGUID): vida, recurso, posición y nivel.
En el daño es el objetivo; en el resto, quien lo hace. Forever escribe 19
campos ahí (dos más que el cliente de retail tras el absorbido, que no se
usan).

Algunos eventos no siguen la regla y van en SPECIAL. Los que no son de combate
(principio y fin de un jefe, cambio de zona...) van en OTHER con sus campos.
*/

const BASE_FIELDS = 9;     // evento + 4 del origen + 4 del destino
const ADVANCED_FIELDS = 19;

// Prefijos de más largo a más corto: SPELL_PERIODIC_ antes que SPELL_.
const PREFIXES = [
  ["SPELL_PERIODIC_", "spell"],
  ["SPELL_BUILDING_", "spell"],
  ["ENVIRONMENTAL_", "environment"],
  ["SPELL_", "spell"],
  ["RANGE_", "spell"],
  ["SWING_", "swing"],
];

// Eventos con un nombre que no dice su prefijo y su sufijo.
const SPECIAL = {
  DAMAGE_SHIELD: ["spell", "DAMAGE"],
  DAMAGE_SPLIT: ["spell", "DAMAGE"],
  DAMAGE_SHIELD_MISSED: ["spell", "MISSED"],
};

// Sufijos que llevan el bloque del registro avanzado.
const ADVANCED_SUFFIXES = new Set(["DAMAGE", "DAMAGE_LANDED", "HEAL", "ENERGIZE", "DRAIN", "LEECH", "CAST_SUCCESS"]);

const num = (v) => (v === undefined || v === "" || v === "nil" ? 0 : Number(v));
const flag = (v) => v !== undefined && v !== "nil" && v !== "" && v !== "0";
const guid = (v) => (v && v !== "0000000000000000" && v !== "nil" ? v : null);
const name = (v) => (v && v !== "nil" ? v : null);
const hex = (v) => parseInt(v, 16) || 0;

function unit(f, at) {
  return { guid: guid(f[at]), name: name(f[at + 1]), flags: hex(f[at + 2]) };
}

// Partes del evento de combate según su nombre: [prefijo, sufijo] o null.
function split(type) {
  if (SPECIAL[type]) return SPECIAL[type];
  for (const [prefix, kind] of PREFIXES) {
    if (type.startsWith(prefix)) return [kind, type.slice(prefix.length)];
  }
  return null;
}

function readPrefix(kind, f, at, ev) {
  if (kind === "spell") {
    ev.spell = { id: num(f[at]), name: name(f[at + 1]), school: hex(f[at + 2]) };
    return at + 3;
  }
  if (kind === "environment") {
    ev.environment = f[at];
    return at + 1;
  }
  return at;   // swing: sin campos
}

// El bloque avanzado se reconoce porque empieza por un GUID (o por ceros).
function hasAdvanced(f, at) {
  const v = f[at];
  return v !== undefined && (v === "0000000000000000" || /^[A-Za-z]+-/.test(v));
}

function readAdvanced(f, at, ev) {
  ev.adv = {
    unit: guid(f[at]),
    owner: guid(f[at + 1]),
    hp: num(f[at + 2]),
    maxHp: num(f[at + 3]),
    powerType: num(String(f[at + 10]).split("|")[0]),
    power: num(String(f[at + 11]).split("|")[0]),
    maxPower: num(String(f[at + 12]).split("|")[0]),
    x: num(f[at + 14]),
    y: num(f[at + 15]),
    level: num(f[at + 18]),
  };
  return at + ADVANCED_FIELDS;
}

const SUFFIX_READERS = {
  DAMAGE(f, at, ev) {
    ev.amount = num(f[at]);
    ev.overkill = Math.max(0, num(f[at + 2]));
    ev.resisted = num(f[at + 4]);
    ev.blocked = num(f[at + 5]);
    ev.absorbed = num(f[at + 6]);
    ev.critical = flag(f[at + 7]);
  },
  MISSED(f, at, ev) {
    ev.missType = f[at];
    ev.amountMissed = num(f[at + 2]);
  },
  HEAL(f, at, ev) {
    ev.amount = num(f[at]);
    ev.overheal = num(f[at + 2]);
    ev.absorbed = num(f[at + 3]);
    ev.critical = flag(f[at + 4]);
  },
  ENERGIZE(f, at, ev) {
    ev.amount = num(f[at]);
    ev.overEnergize = num(f[at + 1]);
    ev.powerType = num(f[at + 2]);
  },
  CAST_FAILED(f, at, ev) {
    ev.failedType = f[at];
  },
  INTERRUPT(f, at, ev) {
    ev.extraSpell = { id: num(f[at]), name: name(f[at + 1]) };
  },
  DISPEL(f, at, ev) {
    ev.extraSpell = { id: num(f[at]), name: name(f[at + 1]) };
  },
};
SUFFIX_READERS.DAMAGE_LANDED = SUFFIX_READERS.DAMAGE;

// Las auras: tipo (BUFF o DEBUFF) y, en las de cargas, cuántas quedan.
function readAura(f, at, ev) {
  ev.auraType = f[at];
  ev.stacks = num(f[at + 1]);
}

function combatEvent(type, f, [kind, suffix]) {
  const ev = { type, suffix, src: unit(f, 1), dst: unit(f, 5) };
  let at = readPrefix(kind, f, BASE_FIELDS, ev);
  if (ADVANCED_SUFFIXES.has(suffix) && hasAdvanced(f, at)) at = readAdvanced(f, at, ev);
  if (suffix.startsWith("AURA_")) readAura(f, at, ev);
  else if (SUFFIX_READERS[suffix]) SUFFIX_READERS[suffix](f, at, ev);
  return ev;
}

// Eventos que no son de combate: cada uno con sus campos.
const OTHER = {
  ENCOUNTER_START: (f) => ({ encounterId: num(f[1]), name: f[2], difficulty: num(f[3]), groupSize: num(f[4]) }),
  ENCOUNTER_END: (f) => ({ encounterId: num(f[1]), name: f[2], difficulty: num(f[3]), groupSize: num(f[4]), success: f[5] === "1" }),
  ZONE_CHANGE: (f) => ({ instanceId: num(f[1]), zone: f[2], difficulty: num(f[3]) }),
  COMBATANT_INFO: (f) => ({ guid: f[1] }),
};

// Base (origen y destino) de los eventos de unidad sin prefijo.
const UNIT_EVENTS = new Set(["UNIT_DIED", "UNIT_DESTROYED", "UNIT_DISSIPATES", "PARTY_KILL"]);

// Evento a partir de sus campos, o null si es uno que no interesa.
function parseEvent(f) {
  const type = f[0];
  if (OTHER[type]) return { type, ...OTHER[type](f) };
  if (UNIT_EVENTS.has(type)) return { type, src: unit(f, 1), dst: unit(f, 5) };
  const parts = split(type);
  return parts ? combatEvent(type, f, parts) : null;
}

module.exports = { parseEvent, ADVANCED_FIELDS };
