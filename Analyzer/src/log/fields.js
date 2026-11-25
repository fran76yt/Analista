/*
Separar los campos de una línea del registro
============================================

Los campos van separados por comas, pero no se puede partir sin más:

  * los nombres van entre comillas y pueden llevar comas ("Gruñido, el Feroz");
  * COMBATANT_INFO mete listas entre corchetes y paréntesis con comas dentro.

Se recorre la línea una vez, llevando la cuenta de comillas y paréntesis, y
solo se corta en las comas de fuera. Las comillas se quitan; "nil" se deja
como texto y lo interpreta quien lee el campo.
*/

const OPEN = { "[": "]", "(": ")" };
const CLOSE = new Set(["]", ")"]);

function splitFields(text) {
  const fields = [];
  let current = "";
  let quoted = false;
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') quoted = false;
      else current += ch;
    } else if (ch === '"') {
      quoted = true;
    } else if (OPEN[ch]) {
      depth++;
      current += ch;
    } else if (CLOSE.has(ch)) {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if (ch === "," && depth === 0) {
      fields.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

module.exports = { splitFields };
