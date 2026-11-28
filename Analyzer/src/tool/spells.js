/*
Tus hechizos, sacados del registro
==================================

Para añadir un hechizo a una rotación hacen falta sus IDs (uno por rango),
y nadie se los sabe. El registro los trae: aquí se sacan los que lanzó el
personaje en su último registro de esa clase, juntando los rangos por
nombre (todos los rangos de un hechizo se llaman igual), y los efectos que
se puso él mismo (Trance de las Sombras y demás). Los talentos no están en
el registro: salen del historial que apunta el addon (los últimos que se
le conocen a ese personaje).

  { log, character,
    spells:  [ { name, ids, count } ],   de más a menos usado
    auras:   [ { name, ids, count } ],
    talents: [ { name, ids, rank, max } ] }   vacía si aún no se han apuntado
*/

const path = require("path");
const { latestLogFor } = require("./latestLog");
const { loadTalents, talentsAt } = require("../talents/load");

function collect(events, pick) {
  const byName = new Map();
  for (const ev of events) {
    if (!ev.spell || !pick(ev)) continue;
    const entry = byName.get(ev.spell.name) || { name: ev.spell.name, ids: new Set(), count: 0 };
    entry.ids.add(ev.spell.id);
    entry.count++;
    byName.set(ev.spell.name, entry);
  }
  return [...byName.values()]
    .map((e) => ({ name: e.name, ids: [...e.ids].sort((a, b) => a - b), count: e.count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "es"));
}

function talentsOf(guid, book) {
  const now = talentsAt(book, guid, Infinity);
  if (!now) return [];
  return now.list
    .map((t) => ({ name: t.name, ids: [t.id], rank: t.rank, max: t.max }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

async function spellsFor({ class: classKey }, book = loadTalents()) {
  const log = await latestLogFor(classKey);
  if (!log) return { error: `no hay ningún registro de un personaje de la clase ${classKey}` };
  const me = log.player.guid;
  return {
    log: path.basename(log.file),
    character: log.character,
    spells: collect(log.events, (ev) => ev.type === "SPELL_CAST_SUCCESS" && ev.src.guid === me),
    auras: collect(log.events, (ev) => ev.type === "SPELL_AURA_APPLIED" && ev.dst && ev.dst.guid === me && ev.src.guid === me),
    talents: talentsOf(me, book),
  };
}

module.exports = { spellsFor };
