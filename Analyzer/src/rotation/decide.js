/*
Qué tocaba pulsar
=================

La primera regla de la rotación que se cumple en ese momento, de arriba
abajo, saltando las de hechizos que el personaje no usa (no los tendrá a su
nivel) o que están en reutilización. null si ninguna se cumple: entonces no
se juzga esa pulsación.

Las reglas con el mismo "group" valen lo mismo entre sí: si tocaba una del
grupo, lanzar otra del grupo que también se cumplía no es un fallo. Así, al
empezar la pelea da igual qué DoT se pone primero si faltan todos.
*/

const { conditionsMet } = require("./conditions");

function applicable(rule, snapshot, knownKeys) {
  return knownKeys.has(rule.cast) && snapshot.ready(rule.cast) && conditionsMet(snapshot, rule);
}

function expectedRule(rotation, snapshot, knownKeys) {
  return rotation.rules.find((rule) => applicable(rule, snapshot, knownKeys)) || null;
}

// Si lanzar actualKey estuvo bien cuando tocaba "expected": es ese hechizo, o
// es otro de su mismo grupo cuya regla también se cumplía.
function acceptable(rotation, snapshot, knownKeys, expected, actualKey) {
  if (expected.cast === actualKey) return true;
  if (!expected.group) return false;
  return rotation.rules.some((rule) => rule.group === expected.group && rule.cast === actualKey && applicable(rule, snapshot, knownKeys));
}

// Claves de los hechizos de la rotación que el personaje usó (por sus IDs).
function knownSpellKeys(rotation, usedIds) {
  const keys = new Set();
  for (const id of usedIds) {
    const key = rotation.spellById.get(id);
    if (key) keys.add(key);
  }
  return keys;
}

module.exports = { expectedRule, acceptable, knownSpellKeys };
