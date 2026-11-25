/*
Fórmulas: "o" de "y" de condiciones
===================================

Una regla de Analista solo sabe decir "y" (todas sus condiciones a la vez).
SimulationCraft dice también "o", "no" y paréntesis. Para traducir, cada
condición de SimulationCraft se pasa a esta forma:

  [ [a, b], [c] ]     se cumple si (a y b) o c

y cada grupo del "o" acaba siendo una regla distinta con el mismo hechizo
(dos reglas seguidas del mismo hechizo valen como un "o").

Cada pieza (literal) es una condición de Analista { cond, value } o algo que
no se puede traducir { unsupported: "texto", reason }; esas se conservan para decir
por qué se desactiva la regla.

  TRUE = [[]]     siempre (un grupo sin nada que cumplir)
  FALSE = []      nunca (ningún grupo)

Las combinaciones crecen rápido (un "y" de dos "o" de dos son cuatro
reglas): pasado MAX_GROUPS se deja de traducir.
*/

const MAX_GROUPS = 4;

class TooComplex extends Error {}

const TRUE = () => [[]];
const FALSE = () => [];
const literal = (lit) => [[lit]];
const unsupported = (text, reason) => literal({ unsupported: text, reason: reason || null });

const isTrue = (f) => f.length > 0 && f.some((group) => group.length === 0);
const isFalse = (f) => f.length === 0;

function limit(f) {
  if (f.length > MAX_GROUPS) throw new TooComplex();
  return f;
}

function or(a, b) {
  if (isTrue(a) || isTrue(b)) return TRUE();
  return limit([...a, ...b]);
}

function and(a, b) {
  const out = [];
  for (const x of a) for (const y of b) out.push([...x, ...y]);
  return limit(out);
}

module.exports = { TRUE, FALSE, literal, unsupported, isTrue, isFalse, or, and, TooComplex, MAX_GROUPS };
