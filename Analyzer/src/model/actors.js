/*
Quién es quién
==============

El registro lo escribe un personaje, pero trae lo de todo el grupo. Lo que se
analiza es solo lo suyo y lo de su mascota:

  * El personaje es el jugador con la marca "mío" (AFFILIATION_MINE) en el
    origen: el juego se la pone solo a quien escribe el registro.
  * Sus mascotas son las unidades de tipo mascota o guardián con esa misma
    marca, o las que el registro avanzado da como suyas (ownerGUID). La
    mascota cambia de GUID cada vez que se invoca, por eso se reúnen todas.

Las marcas son las de COMBATLOG_OBJECT_* del juego.
*/

const FLAGS = {
  AFFILIATION_MINE: 0x1,
  REACTION_HOSTILE: 0x40,
  CONTROL_PLAYER: 0x100,
  TYPE_PLAYER: 0x400,
  TYPE_PET: 0x1000,
  TYPE_GUARDIAN: 0x2000,
};

const isMine = (flags) => (flags & FLAGS.AFFILIATION_MINE) !== 0;
const isPlayerType = (flags) => (flags & FLAGS.TYPE_PLAYER) !== 0;
const isPetType = (flags) => (flags & (FLAGS.TYPE_PET | FLAGS.TYPE_GUARDIAN)) !== 0;
const isHostile = (flags) => (flags & FLAGS.REACTION_HOSTILE) !== 0;

// Objetivo que cuenta para el daño: cualquier criatura que no sea un
// jugador ni algo que controla un jugador. No se usa la marca de hostil
// porque los jefes la pierden a ratos (Arugal al teletransportarse) y los
// jugadores controlados por un jefe siguen siendo jugadores: pegarles no es
// daño útil.
const isNpcTarget = (flags) => (flags & (FLAGS.TYPE_PLAYER | FLAGS.CONTROL_PLAYER)) === 0;

// El personaje que escribió el registro: { guid, name } o null.
function findPlayer(events) {
  for (const ev of events) {
    const src = ev.src;
    if (src && src.guid && isMine(src.flags) && isPlayerType(src.flags)) {
      return { guid: src.guid, name: src.name };
    }
  }
  return null;
}

// GUIDs de las mascotas del personaje a lo largo del registro.
function findPets(events, playerGuid) {
  const pets = new Set();
  const add = (u) => { if (u && u.guid && isMine(u.flags) && isPetType(u.flags)) pets.add(u.guid); };
  for (const ev of events) {
    add(ev.src);
    add(ev.dst);
    if (ev.adv && ev.adv.owner === playerGuid && ev.adv.unit) pets.add(ev.adv.unit);
    if (ev.type === "SPELL_SUMMON" && ev.src.guid === playerGuid && ev.dst.guid) pets.add(ev.dst.guid);
  }
  pets.delete(playerGuid);
  return pets;
}

// Nombre corto (el del personaje, sin el reino): "Avería-Setentayseis-JcJ-EU"
// -> "Avería". Es lo que da UnitName en el juego.
function shortName(fullName) {
  return (fullName || "").split("-")[0];
}

module.exports = { FLAGS, isMine, isHostile, isNpcTarget, findPlayer, findPets, shortName };
