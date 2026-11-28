// Importar listas de SimulationCraft: leer las expresiones y traducirlas.

const test = require("node:test");
const assert = require("node:assert/strict");
const { parseExpression } = require("../src/simc/expr");
const { parseApl } = require("../src/simc/apl");
const { importApl, ImportError } = require("../src/simc/import");
const { buildRotation } = require("../src/rotation/parse");

// Rotación base: los hechizos y efectos con los que se traduce.
const BASE = {
  name: "Prueba", class: "WARLOCK",
  spells: {
    corruption: { name: "Corrupción", ids: [172], duration: 18 },
    agony: { name: "Agonía", ids: [980], duration: 24, simc: ["curse_of_agony"] },
    shadowBolt: { name: "Descarga", ids: [686] },
    lifeTap: { name: "Transfusión", ids: [1454] },
    wand: { name: "Varita", ids: [5019], auto: true, simc: ["shoot"] },
  },
  auras: { shadowTrance: { name: "Trance", ids: [17941], simc: ["nightfall"] } },
  talents: { wrack: { name: "Arruinar", ids: [1234] } },
  priority: [{ cast: "shadowBolt" }],
};

const rulesOf = (text) => importApl(text, BASE).priority;
const whenOf = (line) => rulesOf(line).map((r) => r.when || {});

test("expresiones: prioridad de operadores y texto de cada trozo", () => {
  const t = parseExpression("a&b|!(c<5)");
  assert.equal(t.type, "or");
  assert.equal(t.a.type, "and");
  assert.equal(t.b.type, "not");
  assert.equal(t.b.a.type, "cmp");
  assert.equal(t.b.text, "!(c<5)");
  assert.equal(parseExpression("!c<5").type, "cmp", "el no va pegado: (!c)<5, como en SimulationCraft");
  assert.equal(parseExpression("(a|b)&c").a.text, "(a|b)");
  assert.throws(() => parseExpression("(a&b"), /falta un "\)"/);
  assert.throws(() => parseExpression("a&"), /cortada/);
});

test("listas: principal, añadidos, varias por línea y sin prefijo", () => {
  const lists = parseApl("# comentario\nwarlock=\"x\"\nactions=a\nactions+=/b,if=c/d\nactions.aoe=e");
  assert.deepEqual(lists.get("default").map((a) => a.name), ["a", "b", "d"]);
  assert.equal(lists.get("default")[1].options.if, "c");
  assert.deepEqual(lists.get("aoe").map((a) => a.name), ["e"]);
  assert.deepEqual(parseApl("corruption,if=x\nshadow_bolt").get("default").map((a) => a.name), ["corruption", "shadow_bolt"]);
});

test("condiciones con equivalente", () => {
  assert.deepEqual(whenOf("corruption,if=!ticking"), [{ missing: true }]);
  assert.deepEqual(whenOf("corruption,if=dot.corruption.remains<2&target.time_to_die>10"), [{ remainsBelow: 2, timeToDieAbove: 10 }]);
  assert.deepEqual(whenOf("corruption,if=refreshable"), [{ remainsBelow: 5.4 }], "30 % de 18 s");
  assert.deepEqual(whenOf("life_tap,if=mana.pct<20&health.pct>=50"), [{ manaBelow: 20, healthAbove: 50 }]);
  assert.deepEqual(whenOf("life_tap,if=!(mana.pct>20)"), [{ manaBelow: 20 }], "el no da la vuelta a la comparación");
  assert.deepEqual(whenOf("shadow_bolt,if=buff.nightfall.react"), [{ buff: "shadowTrance" }]);
  assert.deepEqual(whenOf("corruption,if=level<30"), [{ levelBelow: 30 }]);
  assert.deepEqual(whenOf("corruption,if=talent.wrack.enabled"), [{ talent: "wrack" }]);
  assert.deepEqual(whenOf("shadow_bolt,if=!talent.wrack"), [{ noTalent: "wrack" }]);
  assert.deepEqual(whenOf("shadow_bolt,if=buff.nightfall.down"), [{ noBuff: "shadowTrance" }]);
  assert.deepEqual(whenOf("shadow_bolt,if=20>mana.pct"), [{ manaBelow: 20 }], "número a la izquierda");
  assert.deepEqual(whenOf("curse_of_agony,if=remains<3&remains<5"), [{ remainsBelow: 3 }], "dos límites: el más estricto");
});

test("un \"o\" son varias reglas seguidas", () => {
  const rules = rulesOf("corruption,if=!ticking|target.health.pct<20");
  assert.deepEqual(rules.map((r) => r.when), [{ missing: true }, { targetHealthBelow: 20 }]);
  assert.ok(rules.every((r) => r.cast === "corruption" && !r.off));
});

test("listas de varios enemigos fuera, las de uno dentro, run_action_list corta", () => {
  const text = [
    "actions=call_action_list,name=aoe,if=active_enemies>2",
    "actions+=/run_action_list,name=st,if=active_enemies=1",
    "actions+=/life_tap",
    "actions.aoe=corruption",
    "actions.st=shadow_bolt,if=mana.pct>10",
  ].join("\n");
  const { priority, lines } = importApl(text, BASE);
  assert.deepEqual(priority.map((r) => r.cast), ["shadowBolt"]);
  assert.match(lines[0].result, /varios enemigos/);
  assert.match(lines[1].result, /lista "st"/);
});

test("lo que no se entiende queda desactivado, con el motivo", () => {
  const [talent] = rulesOf("corruption,if=talent.absolute_corruption.enabled");
  assert.equal(talent.off, true);
  assert.match(talent.note, /no se entiende: talent\.absolute_corruption\.enabled \(talento que no está en la rotación \(absolute_corruption\)\)/);
  const [unknown] = rulesOf("unstable_affliction");
  assert.equal(unknown.off, true);
  assert.equal(unknown.cast, "unstable_affliction");
  assert.match(unknown.note, /no está en la rotación/);
  const [other] = rulesOf("shadow_bolt,if=dot.corruption.remains>5");
  assert.match(other.note, /otro hechizo \(corruption\)/);
});

test("se omite lo que no es un hechizo y la precombat; sin nada útil, error", () => {
  const { priority, lines } = importApl("actions.precombat=summon_pet\nactions=auto_attack\nactions+=/potion\nactions+=/shoot", BASE);
  assert.deepEqual(priority.map((r) => r.cast), ["wand"]);
  assert.equal(lines.filter((l) => /no es un hechizo/.test(l.result)).length, 2);
  assert.throws(() => importApl("actions=auto_attack", BASE), ImportError);
  assert.throws(() => importApl("level=60", BASE), /no hay ninguna lista/);
});

test("lo importado es una rotación válida, con su consejo en palabras", () => {
  const text = "actions=corruption,if=!ticking\nactions+=/curse_of_agony,if=refreshable\nactions+=/foo\nactions+=/shadow_bolt";
  const priority = rulesOf(text);
  const r = buildRotation({ ...BASE, priority }, "x.json");
  assert.equal(r.rules.length, 3, "la de foo está desactivada");
  assert.equal(priority[0].why, "Según SimulationCraft: Corrupción, cuando el jefe no tiene Corrupción.");
  assert.match(priority[0].note, /^SimulationCraft: corruption,if=!ticking$/);
});
