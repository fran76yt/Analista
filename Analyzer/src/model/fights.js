/*
Visitas a instancias y peleas contra jefes
==========================================

Un registro puede tener varias mazmorras seguidas y ratos en el mundo
abierto. Se parte así:

  * Visita: desde que se entra en una instancia (ZONE_CHANGE con una
    instancia) hasta el siguiente cambio de zona. Solo cuentan las que
    tienen al menos un jefe.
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

function newRun(ev) {
  return { zone: ev.zone, instanceId: ev.instanceId, difficulty: ev.difficulty, start: ev.t, stamp: ev.stamp, fights: [] };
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

function closeFight(run, fight, ev) {
  fight.end = ev.t;
  fight.duration = ev.t - fight.start;
  fight.success = ev.success;
  fight.bossGuid = mainTarget(fight);
  fight.bossDeath = fight.bossGuid ? deathTime(fight, fight.bossGuid) : null;
  run.fights.push(fight);
}

// Lista de visitas con sus peleas, en orden.
function splitRuns(events) {
  const runs = [];
  let run = null;
  let fight = null;
  for (const ev of events) {
    if (ev.type === "ZONE_CHANGE") {
      fight = null;
      run = ev.instanceId ? newRun(ev) : null;
      if (run) runs.push(run);
    } else if (!run) {
      continue;
    } else if (ev.type === "ENCOUNTER_START") {
      fight = newFight(ev);
    } else if (ev.type === "ENCOUNTER_END") {
      if (fight && fight.encounterId === ev.encounterId) closeFight(run, fight, ev);
      fight = null;
    } else if (fight) {
      fight.events.push(ev);
    }
  }
  return runs.filter((r) => r.fights.length > 0);
}

module.exports = { splitRuns, mainTarget };
