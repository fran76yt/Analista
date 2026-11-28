/*
El informe para el addon
========================

Escribe Data/Report.lua con lo que el addon enseña en el juego:

  AnalistaData = {
    version = 1,
    generated = "2026-11-25 10:30",
    characters = {
      { name = "Avería", full = "Avería-Setentayseis-JcJ-EU", class = "WARLOCK",
        runs = { { zone, stamp, talents = { { name, rank, max } } (o nil),
                   fights = { { name, stamp, duration, success,
                   dps, findings = { { kind, title, detail } }, stats } } } } },
    },
  }

Las visitas van de la más nueva a la más antigua, que es como se leen. El
archivo trae todos los personajes analizados; el addon enseña el que está
jugando. Se escribe en un temporal y se renombra al final: si el juego lo
lee justo mientras se escribe (un /reload), nunca encuentra uno a medias.
*/

const fs = require("fs");
const path = require("path");
const { VERSION, REPORT_GLOBAL } = require("../config");
const { toLua } = require("./lua");

const pad = (n) => String(n).padStart(2, "0");

function nowLabel(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fightForGame(f) {
  return {
    name: f.name,
    stamp: f.stamp,
    duration: f.duration,
    success: f.success,
    dps: f.stats.dps || 0,
    findings: f.findings.map(({ kind, title, detail }) => ({ kind, title, detail })),
    stats: f.stats,
  };
}

// Los talentos van sin ID: el addon solo los enseña.
function talentsForGame(talents) {
  return talents ? talents.map(({ name, rank, max }) => ({ name, rank, max })) : undefined;
}

function runForGame(r) {
  return { zone: r.zone, stamp: r.stamp, talents: talentsForGame(r.talents), fights: r.fights.map(fightForGame) };
}

// warnings: problemas que conviene que se vean (rotaciones con errores).
function buildReport(characters, date, warnings = []) {
  return {
    version: VERSION,
    generated: nowLabel(date),
    warnings,
    characters: characters.map((c) => ({
      name: c.name,
      full: c.full,
      class: c.class,
      runs: c.runs.slice().reverse().map(runForGame),
    })),
  };
}

function reportSource(report) {
  return [
    "-- Archivo generado por el analizador de Analista (Analyzer/). No se edita a mano:",
    "-- se vuelve a escribir cada vez que se analizan los registros de combate.",
    `${REPORT_GLOBAL} = ${toLua(report)}`,
    "",
  ].join("\n");
}

function writeReport(file, report) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, reportSource(report), "utf8");
  fs.renameSync(tmp, file);
}

module.exports = { buildReport, reportSource, writeReport };
