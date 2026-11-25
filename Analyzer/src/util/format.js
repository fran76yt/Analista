/*
Textos con números
==================

Cómo se escriben los números en los consejos, siempre igual: con coma
decimal y punto de miles, como en el juego en español.
*/

const nf0 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0, useGrouping: true });
const nf1 = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 0, maximumFractionDigits: 1 });

// 1475 -> "1.475". Intl no agrupa los números de 4 cifras en español; aquí sí,
// para que se lean igual que los de 5.
function number(n) {
  const text = nf0.format(Math.round(n));
  return Math.abs(n) >= 1000 && Math.abs(n) < 10000 ? text.replace(/^(-?\d)(\d{3})$/, "$1.$2") : text;
}

const seconds = (s) => `${nf1.format(s)} s`;
const percent = (p) => `${Math.round(p)} %`;

// Momento de la pelea: "a los 1:05" o "a los 39 s".
function at(offset) {
  const s = Math.max(0, Math.round(offset));
  if (s < 60) return `a los ${s} s`;
  return `a los ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

module.exports = { number, seconds, percent, at };
