/*
Caché de registros ya analizados
================================

Cada vez que se ejecuta, el analizador junta todos los registros de la
carpeta Logs para poder comparar con otras veces. Volver a leer cada uno
cuesta; el resultado de cada archivo se guarda en cache/<archivo>.json con
su tamaño y su fecha, y se reutiliza mientras el archivo no cambie y el
analizador tampoco: la firma lleva una huella del código de src/ y de las
rotaciones (Rotations/), así que tocar una comprobación o editar una
rotación invalida la caché sin tener que acordarse de nada. Quien llama
puede añadir otra huella ("extra"): la del historial de talentos, que
cambia el juicio de las visitas sin cambiar el registro.

El registro que se está escribiendo (el de la partida en curso) cambia de
tamaño, así que siempre se vuelve a leer.
*/

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { PATHS } = require("./config");

const SRC_DIR = __dirname;

function filesIn(dir, ext) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return filesIn(full, ext);
    return e.name.toLowerCase().endsWith(ext) ? [full] : [];
  }).sort();
}

// Huella del analizador: cambia si cambia cualquier archivo de src/ o de
// Rotations/. Se calcula cada vez (son pocos archivos): en modo vigilancia,
// una rotación editada tiene que notarse sin reiniciar.
function analyzerFingerprint() {
  const hash = crypto.createHash("sha1");
  for (const f of [...filesIn(SRC_DIR, ".js"), ...filesIn(PATHS.ROTATIONS, ".json")]) {
    hash.update(path.basename(f)).update(fs.readFileSync(f));
  }
  return hash.digest("hex");
}

function cacheFile(logFile, dir) {
  return path.join(dir, path.basename(logFile) + ".json");
}

function signature(logFile, extra) {
  const st = fs.statSync(logFile);
  return { size: st.size, mtimeMs: st.mtimeMs, analyzer: analyzerFingerprint(), extra: extra || "" };
}

const sameSignature = (a, b) => a && b && a.size === b.size && a.mtimeMs === b.mtimeMs && a.analyzer === b.analyzer && a.extra === b.extra;

function read(logFile, dir, extra) {
  try {
    const saved = JSON.parse(fs.readFileSync(cacheFile(logFile, dir), "utf8"));
    return sameSignature(saved.signature, signature(logFile, extra)) ? saved.result : undefined;
  } catch {
    return undefined;
  }
}

function write(logFile, result, dir, extra) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(cacheFile(logFile, dir), JSON.stringify({ signature: signature(logFile, extra), result }));
}

// Lo último que se guardó de un registro, aunque ya no valga (para saber
// de quién es sin volver a leerlo: eso no cambia).
function peek(logFile, dir = PATHS.CACHE) {
  try {
    return JSON.parse(fs.readFileSync(cacheFile(logFile, dir), "utf8")).result;
  } catch {
    return undefined;
  }
}

// El análisis de un registro, de la caché si vale, o hecho ahora con analyze.
async function cached(logFile, analyze, { dir = PATHS.CACHE, enabled = true, extra = "" } = {}) {
  if (enabled) {
    const hit = read(logFile, dir, extra);
    if (hit !== undefined) return hit;
  }
  const result = await analyze(logFile);
  if (enabled) write(logFile, result, dir, extra);
  return result;
}

module.exports = { cached, peek };
