/*
Resultados de las comprobaciones
================================

Cada comprobación devuelve puntos con un nivel, un título corto (lo que se
ve en la lista) y un detalle con los números y el consejo:

  bad    algo que cuesta daño, vida o la pelea: lo primero que mejorar
  warn   mejorable
  good   bien hecho (para que el informe también diga lo que sale bien)
  info   dato sin juicio (tu DPS frente a otras veces)

El orden de KINDS es el de importancia: el informe los ordena así.
*/

const KINDS = ["bad", "warn", "info", "good"];

function finding(kind, title, detail, extra) {
  if (!KINDS.includes(kind)) throw new Error("Nivel desconocido: " + kind);
  return { kind, title, detail: detail || "", ...(extra || {}) };
}

// Nivel según un valor y dos umbrales ("más es mejor").
function levelAbove(value, bad, warn) {
  if (value < bad) return "bad";
  if (value < warn) return "warn";
  return "good";
}

function byImportance(a, b) {
  return KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind);
}

module.exports = { finding, levelAbove, byImportance, KINDS };
