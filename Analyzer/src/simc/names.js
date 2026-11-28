/*
Nombres de SimulationCraft y hechizos de la rotación
====================================================

SimulationCraft llama a los hechizos por su nombre en inglés en minúsculas
con guiones bajos (shadow_bolt, curse_of_agony). Cada hechizo, efecto y
talento de la rotación se reconoce:

  * por su clave pasada a ese formato (shadowBolt -> shadow_bolt);
  * por los nombres de su lista "simc", para cuando no coinciden
    ("agony": "simc": ["curse_of_agony", "agony"]) o el hechizo se llama
    distinto en otra versión del juego.
*/

const snakeCase = (key) => key.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();

function indexNames(map) {
  const byName = new Map();
  for (const [key, entry] of Object.entries(map || {})) {
    for (const name of [snakeCase(key), ...((entry && entry.simc) || [])]) {
      const lower = name.toLowerCase();
      if (!byName.has(lower)) byName.set(lower, key);
    }
  }
  return byName;
}

// Búsquedas para una rotación (tal cual está en el archivo).
function nameIndex(raw) {
  const spells = indexNames(raw.spells);
  const auras = indexNames(raw.auras);
  const talents = indexNames(raw.talents);
  return {
    spell: (name) => spells.get(String(name).toLowerCase()) || null,
    aura: (name) => auras.get(String(name).toLowerCase()) || null,
    talent: (name) => talents.get(String(name).toLowerCase()) || null,
  };
}

module.exports = { nameIndex, snakeCase };
