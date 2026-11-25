/*
Las rotaciones para el editor
=============================

Lo que necesita el editor de la aplicación para abrir, comprobar y guardar
los archivos de Rotations/. Siempre con la misma lectura y comprobación que
usa el analizador (rotation/parse.js): lo que el editor da por bueno es lo
que el analizador va a usar.

Al guardar se hace antes una copia de lo que había en Rotations/Backups/
(las BACKUPS_KEPT últimas de cada archivo): un cambio que empeore la
rotación se puede deshacer aunque se haya cerrado el editor.
*/

const fs = require("fs");
const path = require("path");
const { PATHS } = require("../config");
const { readRaw, buildRotation, parseRotation, RotationError } = require("../rotation/parse");
const { formatRotation, headerOf } = require("../rotation/format");

const BACKUP_DIR = "Backups";
const BACKUPS_KEPT = 10;
const NEW_HEADER = (name) => `// ${name}\n// Rotación de Analista: se edita desde la aplicación (botón Rotaciones).`;

class ToolError extends Error {}

// Solo nombres de archivo de la carpeta, nada de rutas: el editor no debe
// poder escribir fuera de Rotations/.
function rotationPath(name, dir = PATHS.ROTATIONS) {
  const base = path.basename(String(name || ""));
  if (base !== name || !/^[\w .-]+\.json$/i.test(base)) throw new ToolError(`nombre de rotación no válido: "${name}"`);
  return path.join(dir, base);
}

function list(dir = PATHS.ROTATIONS) {
  if (!fs.existsSync(dir)) return { dir, files: [] };
  const files = fs.readdirSync(dir).filter((f) => /\.json$/i.test(f)).sort().map((file) => {
    const text = fs.readFileSync(path.join(dir, file), "utf8");
    try {
      const r = parseRotation(text, file);
      return { file, name: r.name, class: r.class, error: null };
    } catch (err) {
      if (!(err instanceof RotationError)) throw err;
      let raw = {};
      try { raw = readRaw(text, file); } catch { /* sin nombre */ }
      return { file, name: raw.name || file, class: raw.class || "", error: err.message };
    }
  });
  return { dir, files };
}

function read(file, dir) {
  const target = rotationPath(file, dir);
  if (!fs.existsSync(target)) throw new ToolError(`no existe la rotación "${file}"`);
  const text = fs.readFileSync(target, "utf8");
  const raw = readRaw(text, file);
  // "ok": se ha podido leer; "error": lo que tenga mal (se abre igual, para corregirlo).
  return { ok: true, file, header: headerOf(text), rotation: raw, error: check(raw, file).error };
}

function check(raw, file = "rotación") {
  try {
    buildRotation(raw, file);
    return { ok: true, error: null };
  } catch (err) {
    if (!(err instanceof RotationError)) throw err;
    return { ok: false, error: err.message };
  }
}

const stamp = (d) => d.toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);

function backup(target, dir) {
  if (!fs.existsSync(target)) return null;
  const folder = path.join(dir, BACKUP_DIR);
  fs.mkdirSync(folder, { recursive: true });
  const base = path.basename(target, ".json");
  const copy = path.join(folder, `${base}-${stamp(new Date())}.json`);
  fs.copyFileSync(target, copy);
  const old = fs.readdirSync(folder).filter((f) => f.startsWith(base + "-")).sort();
  for (const f of old.slice(0, Math.max(0, old.length - BACKUPS_KEPT))) fs.unlinkSync(path.join(folder, f));
  return path.basename(copy);
}

// Guarda aunque tenga errores (el analizador no la usará y lo dirá): así no
// se pierde lo que se lleva hecho. Se escribe primero a un temporal para no
// dejar el archivo a medias si algo falla.
function save(file, raw, dir = PATHS.ROTATIONS) {
  const target = rotationPath(file, dir);
  const header = fs.existsSync(target) ? headerOf(fs.readFileSync(target, "utf8")) : NEW_HEADER(raw.name || file);
  const saved = backup(target, dir);
  const tmp = target + ".tmp";
  fs.writeFileSync(tmp, formatRotation(raw, header), "utf8");
  fs.renameSync(tmp, target);
  return { ok: true, file, backup: saved, error: check(raw, file).error };
}

module.exports = { list, read, check, save, rotationPath, ToolError };
