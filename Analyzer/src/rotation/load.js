/*
Las rotaciones de la carpeta Rotations/
=======================================

Se leen todos los .json de la carpeta. Las que tienen errores no se usan y
sus errores se devuelven para contarlos (consola, aplicación e informe).

Para una visita se elige la rotación de la clase del personaje; si hay
varias (aflicción, destrucción...), la que más hechizos suyos ha usado: es
la que de verdad estaba jugando.
*/

const fs = require("fs");
const path = require("path");
const { PATHS } = require("../config");
const { parseRotation, RotationError } = require("./parse");

function loadRotations(dir = PATHS.ROTATIONS) {
  const rotations = [];
  const errors = [];
  if (!fs.existsSync(dir)) return { rotations, errors };
  for (const name of fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith(".json")).sort()) {
    const file = path.join(dir, name);
    try {
      rotations.push(parseRotation(fs.readFileSync(file, "utf8"), name));
    } catch (err) {
      if (!(err instanceof RotationError)) throw err;
      errors.push(err.message);
    }
  }
  return { rotations, errors };
}

// La rotación de la clase que más hechizos comparte con los que se usaron.
function chooseRotation(rotations, classKey, usedIds) {
  let best = null;
  for (const r of rotations) {
    if (r.class !== classKey) continue;
    let hits = 0;
    for (const id of usedIds) if (r.spellById.has(id)) hits++;
    if (!best || hits > best.hits) best = { rotation: r, hits };
  }
  return best ? best.rotation : null;
}

module.exports = { loadRotations, chooseRotation };
