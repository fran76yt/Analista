/*
Valores de JavaScript como código Lua
=====================================

El informe llega al juego como un archivo Lua que el addon carga (está en su
.toc): una tabla con todo lo analizado. Esto escribe objetos, listas,
textos, números y booleanos como su equivalente en Lua. Lo que Lua no tiene
(undefined, funciones) se omite.

Los textos se escapan para que un nombre con comillas, barras o saltos de
línea no rompa el archivo. Los números se redondean a DECIMALS: el juego no
necesita más y el archivo pesa menos.
*/

const DECIMALS = 2;
const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;
const LUA_KEYWORDS = new Set(["and", "break", "do", "else", "elseif", "end", "false", "for", "function", "if", "in",
  "local", "nil", "not", "or", "repeat", "return", "then", "true", "until", "while"]);

function luaString(s) {
  return '"' + String(s)
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\0/g, "\\0") + '"';
}

function luaNumber(n) {
  if (!Number.isFinite(n)) return "0";
  const f = 10 ** DECIMALS;
  return String(Math.round(n * f) / f);
}

function luaKey(k) {
  return IDENTIFIER.test(k) && !LUA_KEYWORDS.has(k) ? k : `[${luaString(k)}]`;
}

function toLua(value, indent = "") {
  if (value === null || value === undefined) return "nil";
  if (typeof value === "string") return luaString(value);
  if (typeof value === "number") return luaNumber(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  const inner = indent + "  ";
  if (Array.isArray(value)) {
    if (value.length === 0) return "{}";
    return "{\n" + value.map((v) => inner + toLua(v, inner) + ",").join("\n") + "\n" + indent + "}";
  }
  if (typeof value === "object") {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined && typeof v !== "function");
    if (entries.length === 0) return "{}";
    return "{\n" + entries.map(([k, v]) => `${inner}${luaKey(k)} = ${toLua(v, inner)},`).join("\n") + "\n" + indent + "}";
  }
  return "nil";
}

module.exports = { toLua, luaString };
