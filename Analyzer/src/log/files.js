/*
Los registros de combate de la carpeta Logs
===========================================

Los archivos que escribe el juego (WoWCombatLog-<fecha>.txt), ordenados del
más antiguo al más reciente: su nombre lleva la fecha, así que basta con
ordenarlos por nombre.
*/

const fs = require("fs");
const path = require("path");
const { PATHS } = require("../config");

function logFiles(dir = PATHS.LOGS) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => PATHS.LOG_PATTERN.test(f))
    .map((f) => path.join(dir, f))
    .sort();
}

module.exports = { logFiles };
