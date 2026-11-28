/*
Historial de talentos
=====================

El registro de combate no dice qué talentos llevabas. Los apunta el addon
en el juego (Core/Talents.lua) en sus SavedVariables de la cuenta,
WTF/Account/<cuenta>/SavedVariables/Analista.lua: por personaje (su GUID,
el mismo del registro), una entrada cada vez que cambian, con la hora.

  loadTalents()               { byGuid, fingerprint } de todas las cuentas
  talentsAt(book, guid, t)    los talentos de ese personaje a la hora t:
                              { list: [ { id, name, rank, max } ],
                                ranks: Map(ID -> rango) }, o null si no se
                              sabe (la visita es de antes de apuntarlos)
  savedVariablesFiles()       los archivos que se leen
  savedVariablesDirs()        sus carpetas, existan ya o no los archivos (para
                              vigilarlas: el archivo aparece al primer /reload)

Cada entrada vale desde su hora hasta la siguiente. La huella (fingerprint)
cambia cuando cambia el historial: entra en la firma de la caché para que,
al aparecer los talentos de una visita ya analizada (WoW escribe las
SavedVariables al hacer /reload), se vuelva a juzgar con ellos.
*/

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { PATHS, TALENTS_GLOBAL } = require("../config");
const { parseSavedVariables, SavedVariablesError } = require("./savedVariables");

const asList = (v) => (Array.isArray(v) ? v : v && typeof v === "object" ? Object.values(v) : []);

function savedVariablesDirs(dir = PATHS.ACCOUNTS) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => path.join(dir, e.name, "SavedVariables"))
    .filter((d) => fs.existsSync(d));
}

function savedVariablesFiles(dir = PATHS.ACCOUNTS) {
  return savedVariablesDirs(dir).map((d) => path.join(d, PATHS.SAVED_VARIABLES)).filter((f) => fs.existsSync(f));
}

function readTalent(t) {
  const id = Number(t && t.id);
  if (!Number.isInteger(id) || id <= 0) return null;
  const rank = Number(t.rank) || 0;
  return { id, name: String(t.name || id), rank, max: Number(t.max) || rank };
}

function readEntry(e) {
  const time = Number(e && e.time);
  if (!Number.isFinite(time)) return null;
  return { time, talents: asList(e.talents).map(readTalent).filter((t) => t && t.rank > 0) };
}

// Junta en byGuid el historial de un archivo. Uno que no se puede leer se
// salta: sin talentos, el análisis sigue como antes.
function addFile(file, byGuid) {
  let vars;
  try {
    vars = parseSavedVariables(fs.readFileSync(file));
  } catch (err) {
    if (err instanceof SavedVariablesError) return;
    throw err;
  }
  const all = vars[TALENTS_GLOBAL];
  if (!all || typeof all !== "object") return;
  for (const [guid, history] of Object.entries(all)) {
    const entries = asList(history).map(readEntry).filter(Boolean);
    byGuid.set(guid, [...(byGuid.get(guid) || []), ...entries].sort((a, b) => a.time - b.time));
  }
}

function fingerprintOf(byGuid) {
  const hash = crypto.createHash("sha1");
  for (const guid of [...byGuid.keys()].sort()) hash.update(guid).update(JSON.stringify(byGuid.get(guid)));
  return hash.digest("hex");
}

function loadTalents(files = savedVariablesFiles()) {
  const byGuid = new Map();
  for (const file of files) addFile(file, byGuid);
  return { byGuid, fingerprint: fingerprintOf(byGuid) };
}

// Un historial ya hecho (las pruebas): { guid: [ { time, talents } ] }.
function talentBook(histories = {}) {
  const byGuid = new Map(Object.entries(histories).map(([g, h]) => [g, h.map(readEntry).filter(Boolean)]));
  return { byGuid, fingerprint: fingerprintOf(byGuid) };
}

function talentsAt(book, guid, t) {
  const history = (book && book.byGuid.get(guid)) || [];
  let current = null;
  for (const entry of history) if (entry.time <= t) current = entry;
  if (!current) return null;
  return { list: current.talents, ranks: new Map(current.talents.map((x) => [x.id, x.rank])) };
}

module.exports = { loadTalents, talentBook, talentsAt, savedVariablesFiles, savedVariablesDirs };
