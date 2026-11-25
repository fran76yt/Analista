/*
Motivos de un lanzamiento fallido
=================================

SPELL_CAST_FAILED trae el motivo como texto, en el idioma del juego ("Aún no
recuperado", "Not yet recovered"). Se agrupan en categorías para que las
comprobaciones no dependan del idioma. Para otro idioma basta con añadir sus
textos aquí; uno que no esté queda como "other".
*/

const REASONS = {
  notReady: ["Aún no recuperado", "Not yet recovered", "Spell is not ready yet."],
  noMana: ["No tienes suficiente maná", "Not enough mana"],
  outOfRange: ["Fuera de alcance", "Out of range"],
  lineOfSight: ["No puedes ver al objetivo", "Target not in line of sight"],
  busy: ["Hay otra acción en curso", "Another action is in progress"],
  interrupted: ["Interrumpido", "Interrupted"],
  moving: ["No puedes hacer eso mientras te mueves", "Can't do that while moving"],
  invalidTarget: ["Objetivo no válido", "Invalid target"],
};

const BY_TEXT = new Map();
for (const [category, texts] of Object.entries(REASONS)) for (const t of texts) BY_TEXT.set(t, category);

function failureCategory(text) {
  return BY_TEXT.get(text) || "other";
}

module.exports = { failureCategory };
