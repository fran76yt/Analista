/*
Analizar un registro
====================

De los eventos de un registro saca, para el personaje que lo escribió, cada
visita a una instancia con sus jefes y, de cada jefe, los puntos de mejora y
las estadísticas (checks/). El resultado no lleva eventos: es pequeño, se
puede guardar en la caché y juntar con el de otros registros.

Las pulsaciones se juzgan con la rotación de la clase (Rotations/*.json):
se elige una por visita, la que más hechizos comparte con lo que se usó.
Las rotaciones con errores no se usan y sus errores van en "warnings".
Los talentos de cada visita salen del historial que apunta el addon
(talents/): las reglas que dependen de un talento los miran, y la visita
los lleva para enseñarlos (null si son de antes de empezar a apuntarlos).

  {
    player: { name, full, guid, class },
    warnings: [ "warlock-affliction.json: regla 3: ..." ],
    runs: [ { zone, stamp, start, rotation, talents: [ { id, name, rank, max } ] | null,
              fights: [ { name, encounterId, stamp, start, duration,
                          success, findings, stats } ] } ]
  }
*/

const { readLog } = require("./log/read");
const { findPlayer, findPets, shortName } = require("./model/actors");
const { splitRuns } = require("./model/fights");
const { buildContext, spellsUsed } = require("./model/context");
const { detectClass } = require("./classes");
const { runChecks } = require("./checks");
const { loadRotations, chooseRotation } = require("./rotation/load");
const { loadTalents, talentsAt } = require("./talents/load");

function castIds(events, guid) {
  const ids = new Set();
  for (const ev of events) if (ev.type === "SPELL_CAST_SUCCESS" && ev.src.guid === guid && ev.spell) ids.add(ev.spell.id);
  return ids;
}

function analyzeFight(run, fight, base) {
  const ctx = buildContext({ run, fight, ...base });
  const { findings, stats } = runChecks(ctx);
  return {
    name: fight.name,
    encounterId: fight.encounterId,
    stamp: fight.stamp,
    start: fight.start,
    duration: fight.duration,
    success: fight.success,
    findings,
    stats,
  };
}

function analyzeRun(run, base, rotations, book) {
  const usedInRun = spellsUsed(run, base.player.guid);
  const rotation = base.cls ? chooseRotation(rotations, base.cls.key, usedInRun) : null;
  const talents = talentsAt(book, base.player.guid, run.start);
  return {
    zone: run.zone,
    stamp: run.stamp,
    start: run.start,
    rotation: rotation ? rotation.name : null,
    talents: talents ? talents.list : null,
    fights: run.fights.map((fight) => analyzeFight(run, fight, { ...base, rotation, usedInRun, talents })),
  };
}

// Quién escribió el registro y de qué clase es (null si no se sabe).
function identifyPlayer(events) {
  const player = findPlayer(events);
  if (!player) return null;
  return { player, cls: detectClass(castIds(events, player.guid)) };
}

// Análisis de una lista de eventos (un registro ya leído). Las rotaciones y
// los talentos se pueden pasar (las pruebas, o para leerlos una vez para
// todos los registros); si no, se leen de Rotations/ y de las
// SavedVariables del juego.
function analyzeEvents(events, { rotations = loadRotations(), talents = loadTalents() } = {}) {
  const who = identifyPlayer(events);
  if (!who) return null;
  const { player, cls } = who;
  const base = { player, pets: findPets(events, player.guid), cls };
  return {
    player: { name: shortName(player.name), full: player.name, guid: player.guid, class: cls ? cls.key : null },
    warnings: rotations.errors,
    runs: splitRuns(events).map((run) => analyzeRun(run, base, rotations.rotations, talents)),
  };
}

async function analyzeFile(file, options) {
  return analyzeEvents(await readLog(file), options);
}

module.exports = { analyzeEvents, analyzeFile, identifyPlayer };
