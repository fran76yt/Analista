/*
Las condiciones, para el editor
===============================

El editor de la aplicación no tiene su propia lista de condiciones: pide
esta, que sale de la misma tabla con la que el analizador las comprueba
(rotation/conditions.js). Una condición nueva aparece sola en el editor.
*/

const { CONDITIONS, NEEDS_DURATION } = require("../rotation/conditions");

function schema() {
  return {
    conditions: Object.entries(CONDITIONS).map(([key, c]) => ({
      key,
      type: c.type,
      unit: c.unit || "",
      label: c.label,
      phrase: c.phrase,
      phraseFalse: c.phraseFalse || "",
      needsDuration: NEEDS_DURATION.includes(key),
    })),
  };
}

module.exports = { schema };
