/*
Probar una rotación con el último registro
==========================================

Para que el editor diga al momento si un cambio mejora o empeora el juicio:
se analiza el último registro de esa clase con la rotación tal y como está
en el editor ("ahora") y con la guardada en el archivo ("antes"), y se
devuelve, de cada jefe, el porcentaje de aciertos con cada una y los fallos
que más se repiten con la nueva.
*/

const fs = require("fs");
const path = require("path");
const { analyzeEvents } = require("../analyze");
const { buildRotation, parseRotation, RotationError } = require("../rotation/parse");
const { rotationPath } = require("./rotations");
const { latestLogFor } = require("./latestLog");

// La rotación guardada en el archivo, si existe y está bien.
function savedRotation(file) {
  if (!file) return null;
  try {
    const target = rotationPath(file);
    return fs.existsSync(target) ? parseRotation(fs.readFileSync(target, "utf8"), file) : null;
  } catch (err) {
    if (err instanceof RotationError) return null;
    throw err;
  }
}

const analyzeWith = (events, rotation) => analyzeEvents(events, { rotations: { rotations: [rotation], errors: [] } });

function fightsOf(analysis) {
  const out = [];
  for (const run of (analysis && analysis.runs) || []) {
    for (const fight of run.fights) out.push({ zone: run.zone, boss: fight.name, stamp: fight.stamp, rotation: fight.stats.rotation || null });
  }
  return out;
}

async function tryRotation({ rotation: raw, file }) {
  const edited = buildRotation(raw, file || "rotación");
  const log = await latestLogFor(edited.class);
  if (!log) return { error: `no hay ningún registro de un personaje de la clase ${edited.class}` };
  const after = fightsOf(analyzeWith(log.events, edited));
  const saved = savedRotation(file);
  const before = saved ? fightsOf(analyzeWith(log.events, saved)) : [];
  return {
    log: path.basename(log.file),
    character: log.character,
    fights: after.map((f, i) => ({
      zone: f.zone,
      boss: f.boss,
      stamp: f.stamp,
      before: before[i] && before[i].rotation ? before[i].rotation.accuracy : null,
      after: f.rotation ? f.rotation.accuracy : null,
      decisions: f.rotation ? f.rotation.decisions : 0,
      mistakes: f.rotation ? f.rotation.mistakes : [],
    })),
  };
}

module.exports = { tryRotation };
