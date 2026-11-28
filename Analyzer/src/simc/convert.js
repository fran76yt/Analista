/*
De una condición de SimulationCraft a condiciones de Analista
=============================================================

Recorre el árbol de expr.js y devuelve una fórmula (logic.js): grupos de
condiciones de Analista unidos por "o". Los "no" se empujan hacia dentro
(no (a y b) = no a o no b) hasta llegar a cada comparación o nombre, que se
da la vuelta: no (maná < 20) es maná >= 20.

Las comparaciones con un número se traducen según lo que mida el nombre
(values.js): maná, vida, vida del jefe y tiempo que le queda tienen
"por debajo de" y "por encima de"; lo que le queda a un efecto del jefe,
remainsBelow y remainsAbove. Analista no distingue < de <=: con números de
segundos o porcentajes, la diferencia no cambia qué tocaba.
*/

const L = require("./logic");
const { value, flag } = require("./values");

// Condición de Analista para "medida < n" y "medida > n".
const BELOW_ABOVE = {
  mana: ["manaBelow", "manaAbove"],
  health: ["healthBelow", "healthAbove"],
  targetHealth: ["targetHealthBelow", "targetHealthAbove"],
  ttd: ["timeToDieBelow", "timeToDieAbove"],
  level: ["levelBelow", "levelAbove"],
  remains: ["remainsBelow", "remainsAbove"],
};

const FLIP = { "<": ">", "<=": ">=", ">": "<", ">=": "<=", "=": "=", "!=": "!=" };
const NEGATE = { "<": ">=", "<=": ">", ">": "<=", ">=": "<", "=": "!=", "!=": "=" };

const COMPARE = {
  "<": (a, b) => a < b, "<=": (a, b) => a <= b, ">": (a, b) => a > b,
  ">=": (a, b) => a >= b, "=": (a, b) => a === b, "!=": (a, b) => a !== b,
};
const ARITH = { "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b, "%": (a, b) => (b ? a / b : 0) };

const constant = (yes) => (yes ? L.TRUE() : L.FALSE());

// Valor numérico de un nodo: un número fijo, una medida o { reason }.
function numeric(node, ctx) {
  if (node.type === "num") return { const: node.value };
  if (node.type === "ident") return value(node.name, ctx);
  if (node.type === "neg") {
    const v = numeric(node.a, ctx);
    return "const" in v ? { const: -v.const } : { reason: "operación con un valor que cambia" };
  }
  if (node.type === "arith" && ARITH[node.op]) {
    const a = numeric(node.a, ctx);
    const b = numeric(node.b, ctx);
    if ("const" in a && "const" in b) return { const: ARITH[node.op](a.const, b.const) };
  }
  return { reason: "operación con un valor que cambia" };
}

// Una medida de un efecto tuyo comparada con un número: solo "lo tienes" o
// "no lo tienes" (buff.x.stack>0, buff.x.remains=0...).
function auraComparison(aura, op, n) {
  const has = COMPARE[op](1, n) && !COMPARE[op](0, n);
  const hasNot = COMPARE[op](0, n) && !COMPARE[op](1, n);
  if (has) return { cond: "buff", value: aura };
  if (hasNot) return { cond: "noBuff", value: aura };
  return null;
}

function comparison(node, negated, ctx) {
  let left = numeric(node.a, ctx);
  let right = numeric(node.b, ctx);
  let op = node.op;
  if (!COMPARE[op]) return L.unsupported(node.text, "comparación sin equivalente");
  if ("const" in left && "const" in right) return constant(COMPARE[op](left.const, right.const) !== negated);
  if ("const" in left) {
    [left, right] = [right, left];
    op = FLIP[op];
  }
  if (left.reason) return L.unsupported(node.text, left.reason);
  if (!("const" in right)) return L.unsupported(node.text, right.reason || "compara dos valores que cambian");
  if (negated) op = NEGATE[op];
  const n = right.const;
  if (left.kind === "aura") {
    const lit = auraComparison(left.aura, op, n);
    return lit ? L.literal(lit) : L.unsupported(node.text, "comparación sin equivalente");
  }
  const pair = BELOW_ABOVE[left.kind];
  if (!pair || op === "=" || op === "!=") return L.unsupported(node.text, "comparación sin equivalente");
  return L.literal({ cond: op.startsWith("<") ? pair[0] : pair[1], value: n });
}

function name(node, negated, ctx) {
  const f = flag(node.name, ctx);
  if ("const" in f) return constant(f.const !== negated);
  if (f.reason) return L.unsupported(node.text, f.reason);
  return L.literal(negated ? f.no : f.yes);
}

// Fórmula de un nodo; negated: si hay un "no" por encima.
function convertNode(node, negated, ctx) {
  switch (node.type) {
    case "and":
      return negated ? L.or(convertNode(node.a, true, ctx), convertNode(node.b, true, ctx))
        : L.and(convertNode(node.a, false, ctx), convertNode(node.b, false, ctx));
    case "or":
      return negated ? L.and(convertNode(node.a, true, ctx), convertNode(node.b, true, ctx))
        : L.or(convertNode(node.a, false, ctx), convertNode(node.b, false, ctx));
    case "not":
      return convertNode(node.a, !negated, ctx);
    case "cmp":
      return comparison(node, negated, ctx);
    case "ident":
      return name(node, negated, ctx);
    case "num":
      return constant((node.value !== 0) !== negated);
    default:
      return L.unsupported(node.text, node.type === "xor" ? "\"o exclusivo\" sin equivalente" : "operación sin equivalente");
  }
}

module.exports = { convertNode };
