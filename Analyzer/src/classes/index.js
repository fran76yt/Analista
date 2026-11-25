/*
Clases conocidas
================

Cada clase es un archivo de datos (ver warlock.js). Para añadir una nueva
basta con crear su archivo y ponerlo en CLASSES: las comprobaciones son las
mismas para todas.

La clase del personaje se deduce de lo que lanza: la que más hechizos propios
(signature) tenga entre sus lanzamientos. Si no se reconoce, se analiza igual
lo que no depende de la clase (actividad, muertes, daño).
*/

const CLASSES = [require("./warlock")];

// Mapa de ID de hechizo -> lista de entradas de la clase (dots, channels...).
function indexById(entries) {
  const map = new Map();
  for (const entry of entries || []) for (const id of entry.ids) map.set(id, entry);
  return map;
}

// Prepara una clase para las comprobaciones: búsquedas por ID ya hechas.
function prepare(cls) {
  return {
    ...cls,
    signatureIds: new Set(cls.signature),
    dotById: indexById(cls.dots),
    channelById: indexById(cls.channels),
    manaRegenById: indexById(cls.manaRegen),
  };
}

const PREPARED = CLASSES.map(prepare);

// La clase que mejor encaja con los hechizos lanzados (un conjunto de IDs).
function detectClass(castIds) {
  let best = null;
  for (const cls of PREPARED) {
    let hits = 0;
    for (const id of castIds) if (cls.signatureIds.has(id)) hits++;
    if (hits > 0 && (!best || hits > best.hits)) best = { cls, hits };
  }
  return best ? best.cls : null;
}

module.exports = { detectClass, CLASSES: PREPARED };
