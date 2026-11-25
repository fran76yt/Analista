/*
Intervalos de tiempo
====================

Casi todo lo que se mide es "cuánto tiempo pasó algo": un DoT puesto, estar
lanzando hechizos, estar sin maná. Se guarda como intervalos [inicio, fin]
en segundos, y estas funciones los juntan, los recortan a la pelea y miden
lo que cubren y los huecos que dejan.
*/

// Junta los que se solapan o se tocan. Devuelve una lista nueva, ordenada.
function union(intervals) {
  const sorted = intervals.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const [a, b] of sorted) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

// Solo la parte dentro de [from, to].
function clip(intervals, from, to) {
  return intervals
    .map(([a, b]) => [Math.max(a, from), Math.min(b, to)])
    .filter(([a, b]) => b > a);
}

// Segundos que cubren (sin contar dos veces lo que se solapa).
function covered(intervals) {
  return union(intervals).reduce((sum, [a, b]) => sum + (b - a), 0);
}

// Huecos entre los intervalos dentro de [from, to]: [inicio, fin].
function gaps(intervals, from, to) {
  const out = [];
  let cursor = from;
  for (const [a, b] of union(clip(intervals, from, to))) {
    if (a > cursor) out.push([cursor, a]);
    cursor = Math.max(cursor, b);
  }
  if (to > cursor) out.push([cursor, to]);
  return out;
}

// Quita de los intervalos lo que cae en los de "remove".
function subtract(intervals, remove) {
  let out = union(intervals);
  for (const [ra, rb] of union(remove)) {
    out = out.flatMap(([a, b]) => {
      if (rb <= a || ra >= b) return [[a, b]];
      const parts = [];
      if (ra > a) parts.push([a, ra]);
      if (rb < b) parts.push([rb, b]);
      return parts;
    });
  }
  return out;
}

module.exports = { union, clip, covered, gaps, subtract };
