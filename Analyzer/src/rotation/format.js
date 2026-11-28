/*
Escribir una rotación
=====================

El editor de la aplicación guarda las rotaciones con esto, así que todas
quedan escritas igual, sea quien sea quien las toque: un hechizo o una regla
por línea (se leen de un vistazo y un cambio se ve en una línea), con las
claves siempre en el mismo orden y una línea en blanco entre reglas.

Los comentarios de la cabecera (las líneas // de antes del "{") se
conservan: explican el archivo. Los de dentro no se pueden conservar al
reescribirlo, por eso las reglas se desactivan con "off": true y no con //.
*/

const TOP_ORDER = ["name", "class", "patch"];
const SECTIONS = ["spells", "auras", "talents", "priority"];
const SPELL_ORDER = ["name", "ids", "duration", "durationById", "cooldown", "auto", "simc"];
const AURA_ORDER = ["name", "ids", "simc"];
const TALENT_ORDER = AURA_ORDER;
const RULE_ORDER = ["cast", "group", "when", "off"];
// Los textos largos de una regla van cada uno en su línea.
const RULE_TEXT_LINES = ["why", "note"];

const INDENT = "  ";

// El mismo objeto con las claves en ese orden (las demás, detrás, como estaban).
function ordered(obj, order) {
  const out = {};
  for (const k of order) if (obj[k] !== undefined) out[k] = obj[k];
  for (const [k, v] of Object.entries(obj)) if (!(k in out) && v !== undefined) out[k] = v;
  return out;
}

// JSON en una línea, con espacios para que se lea: { "a": 1, "b": [1, 2] }.
function inline(v) {
  if (Array.isArray(v)) return `[${v.map(inline).join(", ")}]`;
  if (v && typeof v === "object") {
    const entries = Object.entries(v).filter(([, x]) => x !== undefined);
    if (entries.length === 0) return "{}";
    return `{ ${entries.map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`).join(", ")} }`;
  }
  return JSON.stringify(v);
}

const pair = (k, v) => `${JSON.stringify(k)}: ${inline(v)}`;

function formatMap(map, order, depth) {
  const pad = INDENT.repeat(depth + 1);
  const lines = Object.entries(map || {}).map(([k, v]) => pad + pair(k, ordered(v, order)));
  if (lines.length === 0) return "{}";
  return `{\n${lines.join(",\n")}\n${INDENT.repeat(depth)}}`;
}

function formatRule(rule, depth) {
  const pad = INDENT.repeat(depth + 1);
  const r = ordered(rule, [...RULE_ORDER, ...RULE_TEXT_LINES]);
  const head = Object.entries(r).filter(([k]) => !RULE_TEXT_LINES.includes(k)).map(([k, v]) => pair(k, v));
  const texts = RULE_TEXT_LINES.filter((k) => r[k] !== undefined && r[k] !== "").map((k) => pair(k, r[k]));
  return `${pad}{ ${[head.join(", "), ...texts].filter(Boolean).join(`,\n${pad}  `)} }`;
}

function formatPriority(rules, depth) {
  if (!rules || rules.length === 0) return "[]";
  return `[\n${rules.map((r) => formatRule(r, depth)).join(",\n\n")}\n${INDENT.repeat(depth)}]`;
}

// Las líneas de comentario del principio del archivo (hasta el "{").
function headerOf(text) {
  const lines = [];
  for (const line of String(text || "").split(/\r?\n/)) {
    if (/^\s*\/\//.test(line) || (line.trim() === "" && lines.length > 0)) lines.push(line.trimEnd());
    else if (line.trim() !== "") break;
  }
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  return lines.join("\n");
}

function formatRotation(raw, header = "") {
  const top = ordered(raw, TOP_ORDER);
  const simple = Object.entries(top).filter(([k]) => !SECTIONS.includes(k)).map(([k, v]) => INDENT + pair(k, v));
  const sections = [
    INDENT + `"spells": ${formatMap(raw.spells, SPELL_ORDER, 1)}`,
    INDENT + `"auras": ${formatMap(raw.auras, AURA_ORDER, 1)}`,
    // "talents" es opcional: las rotaciones que no la usan no la llevan.
    raw.talents && Object.keys(raw.talents).length ? INDENT + `"talents": ${formatMap(raw.talents, TALENT_ORDER, 1)}` : null,
    INDENT + `"priority": ${formatPriority(raw.priority, 1)}`,
  ].filter(Boolean);
  const body = `{\n${simple.join(",\n")},\n\n${sections.join(",\n\n")}\n}\n`;
  return header ? `${header}\n${body}` : body;
}

module.exports = { formatRotation, headerOf, inline };
