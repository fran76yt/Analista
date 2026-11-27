/*
Visitas a instancias y peleas contra jefes
==========================================

Un registro puede tener varias mazmorras seguidas y ratos en el mundo
abierto. Se parte así:

  * Entrada: desde que se entra en una instancia (ZONE_CHANGE con una
    instancia y su dificultad; el mundo abierto viene con dificultad 0)
    hasta el siguiente cambio de zona.
  * Visita: una o varias entradas seguidas a la misma instancia. Tras un
    wipe se sale como espíritu y se vuelve a entrar, y eso sigue siendo la
    misma ida a la mazmorra. Una entrada abre visita nueva si se entra en
    otra instancia, si se ha estado fuera más de RETURN_GAP_SECONDS o si en
    ella se mata un jefe que ya estaba muerto (la instancia se reinició).
    Solo cuentan las visitas con al menos un jefe.
  * Pelea: cada jefe, de ENCOUNTER_START a ENCOUNTER_END, con sus eventos y
    si se mató o no. Un jefe que empieza y no acaba (el registro se cortó)
    se descarta: sus números estarían a medias.

El jefe en sí (su GUID) es la criatura que más daño recibe del grupo
durante la pelea: los jefes con ayudantes o fases no traen en el registro
cuál es "el" jefe, y el que más daño se lleva es casi siempre el que importa.
Se guarda también cuándo murió (bossDeath): el combate se cierra un poco
después, y en ese rato ya no queda nada puesto sobre él.
*/

const { isNpcTarget } = require("./actors");
const { RETURN_GAP_SECONDS } = require("../config");

const isInstance = (ev) => Boolean(ev.instanceId && ev.difficulty);

function newEntry(ev) {
  return { zone: ev.zone, instanceId: ev.instanceId, difficulty: ev.difficulty, start: ev.t, end: ev.t, stamp: ev.stamp, fights: [] };
}

function newFight(ev) {
  return { name: ev.name, encounterId: ev.encounterId, start: ev.t, stamp: ev.stamp, events: [] };
}

// Criatura que más daño recibe en la pelea.
function mainTarget(fight) {
  const taken = new Map();
  for (const ev of fight.events) {
    if (ev.suffix !== "DAMAGE" || !ev.dst.guid || !isNpcTarget(ev.dst.flags)) continue;
    taken.set(ev.dst.guid, (taken.get(ev.dst.guid) || 0) + ev.amount);
  }
  let best = null;
  for (const [guid, amount] of taken) if (!best || amount > best.amount) best = { guid, amount };
  return best ? best.guid : null;
}

function deathTime(fight, guid) {
  const death = fight.events.find((ev) => ev.type === "UNIT_DIED" && ev.dst.guid === guid);
  return death ? death.t : null;
}

function closeFight(entry, fight, ev) {
  fight.end = ev.t;
  fight.duration = ev.t - fight.start;
  fight.success = ev.success;
  fight.bossGuid = mainTarget(fight);
  fight.bossDeath = fight.bossGuid ? deathTime(fight, fight.bossGuid) : null;
  entry.fights.push(fight);
}

// Cada entrada en una instancia con sus peleas, en orden. "end" es cuando se
// salió (o el último evento, si el registro acaba dentro).
function splitEntries(events) {
  const entries = [];
  let entry = null;
  let fight = null;
  for (const ev of events) {
    if (entry) entry.end = ev.t;
    if (ev.type === "ZONE_CHANGE") {
      fight = null;
      entry = isInstance(ev) ? newEntry(ev) : null;
      if (entry) entries.push(entry);
    } else if (!entry) {
      continue;
    } else if (ev.type === "ENCOUNTER_START") {
      fight = newFight(ev);
    } else if (ev.type === "ENCOUNTER_END") {
      if (fight && fight.encounterId === ev.encounterId) closeFight(entry, fight, ev);
      fight = null;
    } else if (fight) {
      fight.events.push(ev);
    }
  }
  return entries;
}

const killedIn = (visit) => new Set(visit.fights.filter((f) => f.success).map((f) => f.encounterId));

// ¿Esta entrada es volver a la visita anterior?
function isReturn(visit, entry) {
  if (!visit || visit.instanceId !== entry.instanceId || visit.difficulty !== entry.difficulty) return false;
  if (entry.start - visit.end > RETURN_GAP_SECONDS) return false;
  const killed = killedIn(visit);
  return !entry.fights.some((f) => f.success && killed.has(f.encounterId));
}

// Junta las entradas que son la misma ida a la instancia.
function joinReturns(entries) {
  const visits = [];
  for (const entry of entries) {
    const last = visits[visits.length - 1];
    if (isReturn(last, entry)) {
      last.fights.push(...entry.fights);
      last.end = entry.end;
    } else {
      visits.push(entry);
    }
  }
  return visits;
}

// Lista de visitas con sus peleas, en orden.
function splitRuns(events) {
  return joinReturns(splitEntries(events)).filter((r) => r.fights.length > 0);
}

module.exports = { splitRuns, mainTarget };
