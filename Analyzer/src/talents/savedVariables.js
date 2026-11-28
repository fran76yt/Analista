/*
Leer un archivo de SavedVariables
=================================

WoW guarda las variables de los addons (WTF/.../SavedVariables/<Addon>.lua)
como código Lua, siempre con la misma forma:

  AnalistaTalents = {
  ["Player-1-0000000A"] = {
  {
  ["time"] = 1762200000,
  ["talents"] = { ... },
  }, -- [1]
  },
  }

No hace falta un intérprete de Lua: solo tablas, textos, números, true,
false y nil, y comentarios "--". Esto lo lee y devuelve un objeto con cada
variable. Las tablas que solo tienen posiciones 1..n salen como listas; las
demás, como objetos.
*/

class SavedVariablesError extends Error {}

const ESCAPES = { n: "\n", t: "\t", r: "\r", a: "\x07", b: "\b", f: "\f", v: "\v", "\\": "\\", '"': '"', "'": "'", "\n": "\n" };

function tokenizer(text) {
  let i = 0;
  const fail = (what) => { throw new SavedVariablesError(`${what} (posición ${i})`); };

  function skipSpaceAndComments() {
    for (;;) {
      while (i < text.length && /\s/.test(text[i])) i++;
      if (!text.startsWith("--", i)) return;
      const block = /^--\[(=*)\[/.exec(text.slice(i, i + 20));
      if (block) {
        const end = text.indexOf(`]${block[1]}]`, i);
        i = end < 0 ? text.length : end + block[1].length + 2;
      } else {
        while (i < text.length && text[i] !== "\n") i++;
      }
    }
  }

  // Un texto "..." o '...', con sus escapes (\n, \", \ddd...).
  function readString(quote) {
    let out = "";
    i++;
    while (i < text.length && text[i] !== quote) {
      if (text[i] !== "\\") { out += text[i++]; continue; }
      const next = text[i + 1];
      const digits = /^\d{1,3}/.exec(text.slice(i + 1, i + 4));
      if (digits) { out += String.fromCharCode(Number(digits[0])); i += 1 + digits[0].length; continue; }
      if (!(next in ESCAPES)) fail(`escape desconocido \\${next}`);
      out += ESCAPES[next];
      i += 2;
    }
    if (text[i] !== quote) fail("texto sin cerrar");
    i++;
    return { type: "value", value: Buffer.from(out, "latin1").toString("utf8") };
  }

  function next() {
    skipSpaceAndComments();
    if (i >= text.length) return { type: "end" };
    const c = text[i];
    if ("{}[]=,;".includes(c)) { i++; return { type: c }; }
    if (c === '"' || c === "'") return readString(c);
    const num = /^-?(?:0x[0-9a-f]+|\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?)/i.exec(text.slice(i, i + 40));
    if (num) { i += num[0].length; return { type: "value", value: Number(num[0]) }; }
    const word = /^[A-Za-z_]\w*/.exec(text.slice(i, i + 200));
    if (!word) fail(`carácter inesperado "${c}"`);
    i += word[0].length;
    if (word[0] === "true") return { type: "value", value: true };
    if (word[0] === "false") return { type: "value", value: false };
    if (word[0] === "nil") return { type: "value", value: null };
    return { type: "name", value: word[0] };
  }

  let peeked = null;
  return {
    peek: () => (peeked = peeked || next()),
    take: () => { const t = peeked || next(); peeked = null; return t; },
    fail,
  };
}

// Una tabla con solo las posiciones 1..n es una lista.
function finishTable(entries) {
  const keys = [...entries.keys()];
  const isList = keys.every((k, n) => k === n + 1);
  if (isList) return keys.map((k) => entries.get(k));
  const obj = {};
  for (const [k, v] of entries) obj[k] = v;
  return obj;
}

function readValue(tk) {
  const t = tk.take();
  if (t.type === "value") return t.value;
  if (t.type === "{") return readTable(tk);
  return tk.fail(`se esperaba un valor y hay "${t.value || t.type}"`);
}

function readTable(tk) {
  const entries = new Map();
  let position = 1;
  for (;;) {
    const t = tk.peek();
    if (t.type === "}") { tk.take(); return finishTable(entries); }
    if (t.type === "[") {
      tk.take();
      const key = readValue(tk);
      if (tk.take().type !== "]" || tk.take().type !== "=") tk.fail("se esperaba \"] =\"");
      entries.set(key, readValue(tk));
    } else if (t.type === "name") {
      tk.take();
      if (tk.take().type !== "=") tk.fail(`se esperaba "=" tras ${t.value}`);
      entries.set(t.value, readValue(tk));
    } else {
      entries.set(position++, readValue(tk));
    }
    const sep = tk.peek().type;
    if (sep === "," || sep === ";") tk.take();
    else if (sep !== "}") tk.fail("se esperaba \",\" o \"}\"");
  }
}

// { variable: valor } de todo el archivo (su contenido, Buffer o texto).
// Se recorre byte a byte (latin1) y cada texto se pasa a UTF-8 al final:
// así los escapes \ddd, que son bytes sueltos, quedan bien con las tildes.
function parseSavedVariables(content) {
  const bytes = Buffer.isBuffer(content) ? content : Buffer.from(String(content), "utf8");
  const tk = tokenizer(bytes.toString("latin1"));
  const vars = {};
  for (;;) {
    const t = tk.take();
    if (t.type === "end") return vars;
    if (t.type !== "name") tk.fail("se esperaba el nombre de una variable");
    if (tk.take().type !== "=") tk.fail(`se esperaba "=" tras ${t.value}`);
    vars[t.value] = readValue(tk);
  }
}

module.exports = { parseSavedVariables, SavedVariablesError };
