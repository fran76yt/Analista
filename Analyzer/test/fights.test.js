// Cómo se parte un registro en visitas: volver tras un wipe sigue siendo la
// misma visita; otra ida a la misma instancia, no.

const test = require("node:test");
const assert = require("node:assert/strict");
const { newLog } = require("./helpers/log");
const { splitRuns } = require("../src/model/fights");

const DELVE = 2998;
const A = [3481, "Sombradiente"];
const B = [3482, "Guardián"];
const C = [3480, "Espinasal"];

function boss(log, t, [id, name], success = true) {
  log.start(t, id, name);
  log.end(t + 30, id, name, success);
}

const summary = (log) => splitRuns(log.events()).map((r) => r.fights.map((f) => `${f.name}${f.success ? "" : " (wipe)"}`));

test("volver tras un wipe sigue siendo la misma visita", () => {
  const log = newLog();
  log.zone(0, DELVE, "Excavación");
  boss(log, 180, A, false);
  log.zone(220, 0, "Los Humedales");
  log.zone(370, DELVE, "Excavación");      // corriendo desde el cementerio
  boss(log, 470, A);
  log.zone(600, 0, "Los Humedales");
  log.zone(740, DELVE, "Excavación");
  boss(log, 1300, B);
  log.zone(1600, 0, "Los Humedales");
  // Media hora después, otra ida entera.
  log.zone(3550, DELVE, "Excavación");
  boss(log, 3700, C);
  boss(log, 3950, A);
  boss(log, 4600, B);
  log.zone(4800, 0, "Los Humedales");
  assert.deepEqual(summary(log), [
    ["Sombradiente (wipe)", "Sombradiente", "Guardián"],
    ["Espinasal", "Sombradiente", "Guardián"],
  ]);
});

test("volver enseguida pero matar otra vez un jefe ya muerto es otra visita", () => {
  const log = newLog();
  log.zone(0, DELVE, "Excavación");
  boss(log, 100, A);
  log.zone(200, 0, "Los Humedales");
  log.zone(300, DELVE, "Excavación");      // reinicio rápido
  boss(log, 400, A);
  assert.deepEqual(summary(log), [["Sombradiente"], ["Sombradiente"]]);
});

test("otra instancia entre medias o el mundo con su número no juntan visitas", () => {
  const log = newLog();
  log.zone(0, DELVE, "Excavación");
  boss(log, 100, A, false);
  log.zone(200, 33, "Otra mazmorra");
  log.zone(300, DELVE, "Excavación");
  boss(log, 400, A);
  log.raw(500, 'ZONE_CHANGE,1,"Kalimdor",0');   // continente: no es instancia
  log.zone(600, DELVE, "Excavación");
  boss(log, 700, B);
  assert.deepEqual(summary(log), [["Sombradiente (wipe)"], ["Sombradiente", "Guardián"]]);
});
