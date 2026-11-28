/*
Las condiciones, para el editor
===============================

El editor de la aplicación no tiene su propia lista de condiciones: pide
esta, que sale de la misma tabla con la que el analizador las comprueba
(rotation/conditions.js). Una condición nueva aparece sola en el editor.
*/

const { CONDITIONS, NEEDS_DURATION } = require("../rotation/conditions");

// Número con el que empieza una condición nueva en el editor, según su
// unidad, si la condición no dice otro ("initial").
const INITIAL_BY_UNIT = { s: 2, "%": 20 };

function initialOf(c) {
  if (c.type !== "number") return null;
  return c.initial !== undefined ? c.initial : INITIAL_BY_UNIT[c.unit] || 0;
}

function schema() {
  return {
    conditions: Object.entries(CONDITIONS).map(([key, c]) => ({
      key,
      type: c.type,
      unit: c.unit || "",
      initial: initialOf(c),
      label: c.label,
      phrase: c.phrase,
      phraseFalse: c.phraseFalse || "",
      needsDuration: NEEDS_DURATION.includes(key),
    })),
  };
}

module.exports = { schema };
