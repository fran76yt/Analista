/*
Configuración del analizador
============================

Todos los valores fijos en un sitio: dónde están los archivos, a partir de
cuándo algo cuenta como fallo y cuánto se guarda. Las comprobaciones leen de
aquí sus umbrales para que ajustar el criterio no obligue a tocar su lógica.
*/

const path = require("path");

// La carpeta del analizador es AddOns/Analista/Analyzer: de ahí se llega
// a la del juego (_forever_), donde WoW escribe los registros de combate.
const ANALYZER_DIR = path.resolve(__dirname, "..");
const ADDON_DIR = path.resolve(ANALYZER_DIR, "..");
const GAME_DIR = path.resolve(ADDON_DIR, "..", "..", "..");

module.exports = {
  // Versión del formato del informe (Data/Report.lua): se sube si cambia su
  // forma, y el addon (Const.REPORT_VERSION) tiene que entender la misma.
  VERSION: 1,

  PATHS: {
    LOGS: path.join(GAME_DIR, "Logs"),
    LOG_PATTERN: /^WoWCombatLog.*\.txt$/i,
    // El informe que lee el addon (listado en su .toc).
    REPORT: path.join(ADDON_DIR, "Data", "Report.lua"),
    // Resultados de cada registro ya analizado, para no repetir el trabajo.
    CACHE: path.join(ANALYZER_DIR, "cache"),
    // Rotaciones editables con las que se juzga cada pulsación.
    ROTATIONS: path.join(ADDON_DIR, "Rotations"),
    // Cuentas del juego: en <cuenta>/SavedVariables/Analista.lua deja el
    // addon el historial de talentos (Core/Talents.lua).
    ACCOUNTS: path.join(GAME_DIR, "WTF", "Account"),
    SAVED_VARIABLES: "Analista.lua",
  },

  // Variable de las SavedVariables con el historial de talentos.
  TALENTS_GLOBAL: "AnalistaTalents",

  // Variable global que define el informe en el juego.
  REPORT_GLOBAL: "AnalistaData",

  // Peleas que se guardan por personaje (las más recientes).
  MAX_RUNS_PER_CHARACTER: 30,

  // Volver a la misma instancia antes de este tiempo (tras un wipe, a
  // reparar...) sigue siendo la misma visita. Correr desde el cementerio son
  // dos o tres minutos; media hora fuera ya suele ser otra ida.
  RETURN_GAP_SECONDS: 15 * 60,

  // Tiempo global de reutilización: lo que ocupa un hechizo instantáneo.
  GCD: 1.5,

  // Con --watch, cuánto se espera tras el último cambio del registro antes de
  // analizar (el juego escribe a ráfagas).
  WATCH_DELAY_MS: 5000,

  CHECKS: {
    // Peleas más cortas no se juzgan por el tiempo que se mantiene algo: no
    // da tiempo a ponerlo y el porcentaje no dice nada.
    MIN_FIGHT_SECONDS: 20,

    ACTIVITY: {
      GAP_SECONDS: 2.5,        // un hueco así sin lanzar nada se señala
      MAX_GAPS_LISTED: 3,
      BAD_PERCENT: 80,         // por debajo, mal; por debajo de WARN, mejorable
      WARN_PERCENT: 90,
    },

    UPTIME: {
      BAD_PERCENT: 70,
      WARN_PERCENT: 85,
      LATE_START_SECONDS: 3,   // ponerlo por primera vez más tarde que esto se dice
    },

    MANA: {
      LOW_FRACTION: 0.1,       // por debajo del 10 % se está "sin maná"
      WARN_LOW_SHARE: 0.1,     // pasar así más del 10 % de la pelea se dice
      BAD_LOW_SHARE: 0.25,
    },

    FAILURES: {
      NOT_READY_WARN: 5,       // pulsaciones antes de tiempo que merecen aviso
    },

    DEATH: {
      RECAP_SECONDS: 5,        // golpes que se enseñan antes de morir
      RECAP_HITS: 4,
    },

    DAMAGE: {
      TOP_SPELLS: 5,
    },

    ROTATION: {
      MIN_DECISIONS: 5,        // con menos pulsaciones juzgadas, no se dice nada
      BAD_PERCENT: 70,
      WARN_PERCENT: 85,
      TOP_MISTAKES: 3,         // fallos distintos que se enseñan
      EXAMPLES: 4,             // momentos que se dicen de cada uno
      // Margen de reacción: un fallo solo cuenta si lo que tocaba ya tocaba
      // este tiempo antes (un DoT que cae justo cuando ya estabas lanzando
      // otra cosa no es un fallo).
      REACTION_SECONDS: 1,
    },
  },
};
