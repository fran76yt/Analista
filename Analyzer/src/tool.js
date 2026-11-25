#!/usr/bin/env node
/*
Órdenes para el editor de rotaciones
====================================

La aplicación de escritorio (App/) tiene un editor de rotaciones, pero no
sabe leerlas ni comprobarlas por su cuenta: se lo pide a esto, para que
haya una sola forma de hacerlo (la del analizador). Cada orden lee lo que
necesite de la entrada estándar (JSON) y responde con una línea JSON.

  node src/tool.js schema            las condiciones que existen
  node src/tool.js list              las rotaciones de Rotations/
  node src/tool.js read <archivo>    una rotación, con su cabecera
  node src/tool.js check [archivo]   ¿está bien? (entrada: la rotación)
  node src/tool.js save <archivo>    guardarla (entrada: la rotación)
  node src/tool.js import-simc       entrada { rotation, text }: la lista de
                                     SimulationCraft como reglas de esa rotación
  node src/tool.js try               entrada { rotation, file }: aciertos con
                                     el último registro, antes y ahora
  node src/tool.js spells            entrada { class }: hechizos y efectos del
                                     último registro de esa clase

Si algo falla, la respuesta es { "error": "..." } (y sale con código 1).
Las que miran una rotación (read, check, save) responden además "ok": true
cuando la orden ha ido bien; su "error" es entonces lo que tiene mal la
rotación, que no impide abrirla ni guardarla.
*/

const rotations = require("./tool/rotations");
const { schema } = require("./tool/schema");
const { tryRotation } = require("./tool/try");
const { spellsFor } = require("./tool/spells");
const { importApl, ImportError } = require("./simc/import");
const { RotationError } = require("./rotation/parse");

const KNOWN_ERRORS = [rotations.ToolError, RotationError, ImportError];

const COMMANDS = {
  schema: () => schema(),
  list: () => rotations.list(),
  read: (input, [file]) => rotations.read(file),
  check: (input, [file]) => rotations.check(input, file),
  save: (input, [file]) => rotations.save(file, input),
  "import-simc": (input) => importApl(input.text, input.rotation),
  try: (input) => tryRotation(input),
  spells: (input) => spellsFor(input),
};
const NEEDS_INPUT = new Set(["check", "save", "import-simc", "try", "spells"]);

async function readInput() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString("utf8").replace(/^﻿/, "");
  return text.trim() ? JSON.parse(text) : {};
}

async function main() {
  const [name, ...args] = process.argv.slice(2);
  const command = COMMANDS[name];
  if (!command) throw new rotations.ToolError(`orden desconocida: "${name}" (valen: ${Object.keys(COMMANDS).join(", ")})`);
  const input = NEEDS_INPUT.has(name) ? await readInput() : {};
  return command(input, args);
}

main().then((result) => {
  process.stdout.write(JSON.stringify(result) + "\n");
  if (result && result.error && !("ok" in result)) process.exitCode = 1;
}).catch((err) => {
  const known = KNOWN_ERRORS.some((E) => err instanceof E) || err instanceof SyntaxError;
  process.stdout.write(JSON.stringify({ error: known ? err.message : `error inesperado: ${err.stack || err.message}` }) + "\n");
  process.exitCode = 1;
});
