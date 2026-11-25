// Lectura del registro: campos, horas y eventos.

const test = require("node:test");
const assert = require("node:assert/strict");
const { splitFields } = require("../src/log/fields");
const { parseStamp } = require("../src/log/time");
const { parseLine } = require("../src/log/read");

test("separa los campos respetando comillas y corchetes", () => {
  assert.deepEqual(splitFields('A,"Gruñido, el Feroz",0x10'), ["A", "Gruñido, el Feroz", "0x10"]);
  assert.deepEqual(splitFields("X,[(1,2),(3,4)],(0,0),Y"), ["X", "[(1,2),(3,4)]", "(0,0)", "Y"]);
  assert.deepEqual(splitFields(""), [""]);
});

test("lee la hora con año y sin él", () => {
  const a = parseStamp("11/24/2026 22:02:36.2231");
  assert.equal(a.label, "2026-11-24 22:02");
  const b = parseStamp("11/24/2026 22:02:37.2231");
  assert.ok(Math.abs(b.seconds - a.seconds - 1) < 1e-6);
  assert.ok(parseStamp("11/24 22:02:36.223").label.endsWith("-11-24 22:02"));
  assert.equal(parseStamp("no es una hora"), null);
});

const DAMAGE = '11/24/2026 22:03:11.8371  SPELL_PERIODIC_DAMAGE,Player-6942-012E757B,"Bruja-Reino",0x511,0x80000000,'
  + 'Creature-0-6868-33-111262-3851-000285FB65,"Canoso",0xa48,0x80000000,6223,"Corrupción",0x20,'
  + 'Creature-0-6868-33-111262-3851-000285FB65,0000000000000000,1324,1716,75,0,909,0,0,0,0,912,912,0,-208.33,2101.79,0,2.3905,19,'
  + '35,34,-1,32,0,0,0,nil,nil,nil,ST';

test("evento de daño con el registro avanzado", () => {
  const ev = parseLine(DAMAGE);
  assert.equal(ev.type, "SPELL_PERIODIC_DAMAGE");
  assert.equal(ev.suffix, "DAMAGE");
  assert.equal(ev.src.guid, "Player-6942-012E757B");
  assert.equal(ev.src.flags, 0x511);
  assert.deepEqual(ev.spell, { id: 6223, name: "Corrupción", school: 0x20 });
  assert.equal(ev.adv.hp, 1324);
  assert.equal(ev.adv.maxPower, 912);
  assert.equal(ev.adv.level, 19);
  assert.equal(ev.amount, 35);
  assert.equal(ev.overkill, 0);
  assert.equal(ev.critical, false);
});

test("cuerpo a cuerpo, auras, fallos y jefes", () => {
  const swing = parseLine('11/24/2026 22:03:09.0021  SWING_DAMAGE,Creature-0-1-2-3-4-5,"Lobo",0xa48,0x80000000,Player-1-2,"Tanque",0x512,0x80000000,'
    + "Creature-0-1-2-3-4-5,0000000000000000,1563,1563,76,0,791,0,0,0,1,0,0,0,-211.84,2102.55,0,0.0274,18,27,54,-1,1,0,0,0,nil,nil,nil");
  assert.equal(swing.amount, 27);
  assert.equal(swing.spell, undefined);
  const aura = parseLine('11/24/2026 22:02:36.5211  SPELL_AURA_APPLIED,Player-1-1,"A",0x528,0x80000000,Player-1-2,"B",0x512,0x80000000,20217,"Bendición de los Reyes",0x2,BUFF');
  assert.equal(aura.auraType, "BUFF");
  const failed = parseLine('11/24/2026 22:03:13.0611  SPELL_CAST_FAILED,Player-1-1,"A",0x511,0x80000000,0000000000000000,nil,0x80000000,0x80000000,1014,"Terror de agonía",0x20,"Aún no recuperado"');
  assert.equal(failed.failedType, "Aún no recuperado");
  assert.equal(failed.dst.guid, null);
  const end = parseLine('11/24/2026 22:06:48.7581  ENCOUNTER_END,2748,"Rethilgore",1,5,1,26549');
  assert.deepEqual([end.encounterId, end.name, end.success], [2748, "Rethilgore", true]);
  assert.equal(parseLine("11/24/2026 22:06:48.7581  EVENTO_DESCONOCIDO,1,2"), null);
  assert.equal(parseLine("basura"), null);
});
