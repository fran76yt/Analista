/*
Leer un registro entero
=======================

Recorre el archivo línea a línea (un registro de una mazmorra pasa de los
8 MB, así que no se carga de golpe en memoria) y devuelve los eventos ya
leídos, cada uno con su hora:

  { t: segundos, stamp: "AAAA-MM-DD hh:mm", type, ... }

Las líneas que no se entienden se saltan: un registro cortado a medias (el
juego se cerró escribiendo) no debe impedir analizar el resto.
*/

const fs = require("fs");
const readline = require("readline");
const { splitFields } = require("./fields");
const { parseStamp } = require("./time");
const { parseEvent } = require("./event");

const SEPARATOR = "  ";   // entre la hora y el evento

function parseLine(line) {
  const cut = line.indexOf(SEPARATOR);
  if (cut < 0) return null;
  const stamp = parseStamp(line.slice(0, cut));
  if (!stamp) return null;
  const ev = parseEvent(splitFields(line.slice(cut + SEPARATOR.length)));
  if (!ev) return null;
  ev.t = stamp.seconds;
  ev.stamp = stamp.label;
  return ev;
}

async function readLog(file) {
  const events = [];
  const lines = readline.createInterface({ input: fs.createReadStream(file, { encoding: "utf8" }), crlfDelay: Infinity });
  for await (const line of lines) {
    const ev = parseLine(line);
    if (ev) events.push(ev);
  }
  return events;
}

module.exports = { readLog, parseLine };
