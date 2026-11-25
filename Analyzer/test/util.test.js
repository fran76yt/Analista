// Intervalos, números en texto y el paso a Lua.

const test = require("node:test");
const assert = require("node:assert/strict");
const { union, clip, covered, gaps, subtract } = require("../src/util/intervals");
const fmt = require("../src/util/format");
const { toLua } = require("../src/report/lua");

test("intervalos: juntar, recortar, medir y huecos", () => {
  assert.deepEqual(union([[5, 7], [0, 2], [1, 3], [3, 4]]), [[0, 4], [5, 7]]);
  assert.deepEqual(clip([[0, 10]], 2, 5), [[2, 5]]);
  assert.equal(covered([[0, 2], [1, 3]]), 3);
  assert.deepEqual(gaps([[2, 3], [5, 6]], 0, 8), [[0, 2], [3, 5], [6, 8]]);
  assert.deepEqual(subtract([[0, 10]], [[2, 3], [8, 12]]), [[0, 2], [3, 8]]);
});

test("números como en el juego en español", () => {
  assert.equal(fmt.number(1475), "1.475");
  assert.equal(fmt.number(26549), "26.549");
  assert.equal(fmt.number(56.4), "56");
  assert.equal(fmt.seconds(26.54), "26,5 s");
  assert.equal(fmt.at(39.2), "a los 39 s");
  assert.equal(fmt.at(65), "a los 1:05");
});

test("Lua: textos escapados, claves y listas", () => {
  assert.equal(toLua('dice "hola"\n\\'), '"dice \\"hola\\"\\n\\\\"');
  assert.equal(toLua({ a: 1, "con espacio": true, end: 2 }), '{\n  a = 1,\n  ["con espacio"] = true,\n  ["end"] = 2,\n}');
  assert.equal(toLua([1.23456, null]), "{\n  1.23,\n  nil,\n}");
  assert.equal(toLua({ f: () => 1, u: undefined }), "{}");
});
