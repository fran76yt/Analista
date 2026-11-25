/*
Expresiones de SimulationCraft
==============================

Las condiciones de una lista de SimulationCraft ("if=...") son expresiones
como dot.agony.remains<5&(mana.pct>20|buff.nightfall.up). Esto las lee y
devuelve su árbol, que convert.js traduce a condiciones de Analista.

Prioridad de los operadores, de menos a más (la de SimulationCraft):

  |              o
  ^              o exclusivo
  &              y
  = != < <= > >= ~ !~   comparaciones
  + -            suma y resta
  * % %%         multiplicación, división (%) y resto (%%)
  ! - @          no, negativo y valor absoluto

Cada nodo lleva el trozo de texto del que sale (text): así, lo que no se
entiende se puede decir tal y como estaba escrito.
*/

class SimcError extends Error {}

const TOKEN = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_.]*)|(<=|>=|!=|!~|%%|&&|\|\||[<>=~&|^!+\-*%@()]))/y;
const OP_ALIASES = { "&&": "&", "||": "|" };

function tokenize(source) {
  const tokens = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < source.length && source.slice(TOKEN.lastIndex).trim() !== "") {
    const from = TOKEN.lastIndex;
    const m = TOKEN.exec(source);
    if (!m) throw new SimcError(`no se entiende "${source.slice(from).trim()}"`);
    const lexeme = m[1] || m[2] || m[3];
    const pos = TOKEN.lastIndex - lexeme.length;
    const end = TOKEN.lastIndex;
    if (m[1] !== undefined) tokens.push({ kind: "num", value: Number(m[1]), pos, end });
    else if (m[2] !== undefined) tokens.push({ kind: "ident", value: m[2], pos, end });
    else tokens.push({ kind: "op", value: OP_ALIASES[m[3]] || m[3], pos, end });
  }
  return tokens;
}

// Niveles de operadores binarios, de menos a más prioridad.
const LEVELS = [
  { ops: ["|"], type: "or" },
  { ops: ["^"], type: "xor" },
  { ops: ["&"], type: "and" },
  { ops: ["=", "!=", "<", "<=", ">", ">=", "~", "!~"], type: "cmp" },
  { ops: ["+", "-"], type: "arith" },
  { ops: ["*", "%", "%%"], type: "arith" },
];
const UNARY = { "!": "not", "-": "neg", "@": "abs", "+": "plus" };

function parseExpression(source) {
  const tokens = tokenize(source);
  let i = 0;
  const peek = () => tokens[i];
  const isOp = (t, ops) => !!t && t.kind === "op" && ops.includes(t.value);
  const node = (fields, start, end) => ({ ...fields, text: source.slice(start, end).trim(), start, end });

  function binary(level) {
    if (level === LEVELS.length) return unary();
    let left = binary(level + 1);
    while (isOp(peek(), LEVELS[level].ops)) {
      const op = tokens[i++].value;
      const right = binary(level + 1);
      left = node({ type: LEVELS[level].type, op, a: left, b: right }, left.start, right.end);
    }
    return left;
  }

  function unary() {
    const t = peek();
    if (!isOp(t, Object.keys(UNARY))) return primary();
    i++;
    const inner = unary();
    const type = UNARY[t.value];
    return type === "plus" ? inner : node({ type, a: inner }, t.pos, inner.end);
  }

  function group(open) {
    const inner = binary(0);
    const close = tokens[i++];
    if (!isOp(close, [")"])) throw new SimcError(`falta un ")" en "${source}"`);
    return { ...inner, start: open.pos, end: close.end, text: source.slice(open.pos, close.end).trim() };
  }

  function primary() {
    const t = tokens[i++];
    if (!t) throw new SimcError(`la condición "${source}" está cortada`);
    if (t.kind === "num") return node({ type: "num", value: t.value }, t.pos, t.end);
    if (t.kind === "ident") {
      // floor(...), ceil(...): funciones; se leen, pero no se traducen.
      if (isOp(peek(), ["("])) {
        const inner = group(tokens[i++]);
        return node({ type: "call", name: t.value, a: inner }, t.pos, inner.end);
      }
      return node({ type: "ident", name: t.value }, t.pos, t.end);
    }
    if (isOp(t, ["("])) return group(t);
    throw new SimcError(`sobra "${t.value}" en "${source}"`);
  }

  const tree = binary(0);
  if (i < tokens.length) throw new SimcError(`sobra "${source.slice(tokens[i].pos).trim()}" en "${source}"`);
  return tree;
}

module.exports = { parseExpression, tokenize, SimcError };
