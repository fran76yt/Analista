/*
Lo que necesita cada comprobación de una pelea
==============================================

Se prepara una vez por pelea y se pasa a todas las comprobaciones, para que
ninguna tenga que volver a buscar quién es el personaje o cuándo estuvo
muerto:

  fight      la pelea (nombre, inicio, fin, duración, jefe, eventos)
  player     { guid, name } del personaje
  pets       GUIDs de sus mascotas
  cls        datos de su clase (classes/), o null si no se reconoce
  rotation   rotación con la que se juzgan sus pulsaciones (rotation/), o null
  usedInRun  IDs de hechizos que usó en toda la visita (lanzados o puestos)
  talents    sus talentos en esa visita (talents/load.js), o null si no se saben
  dead       intervalos en los que estuvo muerto
  own(ev)    si el evento lo hace el personaje
  mine(ev)   si lo hace el personaje o una de sus mascotas
  offset(t)  segundos desde que empezó la pelea
*/

// Muerto desde UNIT_DIED hasta que vuelve a hacer algo (resucitar, lanzar...),
// o hasta el final de la pelea.
function deadIntervals(fight, guid) {
  const out = [];
  let since = null;
  for (const ev of fight.events) {
    if (ev.type === "UNIT_DIED" && ev.dst.guid === guid) since = ev.t;
    else if (since !== null && ev.src && ev.src.guid === guid) {
      out.push([since, ev.t]);
      since = null;
    }
  }
  if (since !== null) out.push([since, fight.end]);
  return out;
}

// Hechizos que el personaje usó en la visita: los que lanzó y los que puso.
function spellsUsed(run, guid) {
  const used = new Set();
  for (const fight of run.fights) {
    for (const ev of fight.events) {
      if (ev.spell && ev.src.guid === guid && (ev.type === "SPELL_CAST_SUCCESS" || ev.type === "SPELL_AURA_APPLIED")) {
        used.add(ev.spell.id);
      }
    }
  }
  return used;
}

function buildContext({ run, fight, player, pets, cls, rotation, usedInRun, talents }) {
  return {
    run,
    fight,
    player,
    pets,
    cls,
    rotation: rotation || null,
    usedInRun,
    talents: talents || null,
    dead: deadIntervals(fight, player.guid),
    own: (ev) => !!ev.src && ev.src.guid === player.guid,
    mine: (ev) => !!ev.src && (ev.src.guid === player.guid || pets.has(ev.src.guid)),
    offset: (t) => t - fight.start,
  };
}

module.exports = { buildContext, spellsUsed, deadIntervals };
