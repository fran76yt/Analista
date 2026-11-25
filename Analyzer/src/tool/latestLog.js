/*
El último registro de una clase
===============================

Para probar una rotación o elegir hechizos hace falta un registro de un
personaje de esa clase: el más reciente que haya. De quién es cada registro
se mira primero en la caché del analizador (ya lo sabe, aunque el análisis
guardado esté viejo) y, si no está, leyéndolo.
*/

const { logFiles } = require("../log/files");
const { readLog } = require("../log/read");
const { peek } = require("../cache");
const { identifyPlayer } = require("../analyze");
const { shortName } = require("../model/actors");

function cachedClass(file) {
  const saved = peek(file);
  return saved && saved.player ? saved.player.class : undefined;
}

// { file, events, player, cls } del registro más reciente de esa clase, o null.
async function latestLogFor(classKey, dir) {
  for (const file of logFiles(dir).reverse()) {
    const known = cachedClass(file);
    if (known !== undefined && known !== classKey) continue;
    const events = await readLog(file);
    const who = identifyPlayer(events);
    if (who && who.cls && who.cls.key === classKey) {
      return { file, events, player: who.player, character: shortName(who.player.name) };
    }
  }
  return null;
}

module.exports = { latestLogFor };
