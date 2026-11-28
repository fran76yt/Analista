/*
Condiciones de las reglas de una rotación
=========================================

Las que se pueden poner en "when" (ver la cabecera de Rotations/*.json).
Cada una recibe el estado del momento (state.js), la regla y el valor
escrito en el archivo, y dice si se cumple. Están todas aquí, en una tabla,
y de esta tabla sale todo lo demás:

  * el lector de rotaciones (parse.js) rechaza las que no existen;
  * el editor de la aplicación construye sus desplegables y las frases de
    cada regla (ver tool/schema.js);
  * el importador de SimulationCraft traduce a ellas (simc/convert.js).

Así añadir una condición nueva es añadir una entrada aquí.

  type     qué valor lleva en el archivo, para validarlo ("number", "boolean",
           "aura": la clave de una de las "auras" de la rotación, o
           "talent": la de uno de sus "talents")
  label    cómo se llama en el editor
  unit     unidad del número ("s", "%" o ninguna), para el editor
  initial  número con el que empieza en el editor al elegirla (si no se
           pone, el de su unidad: ver tool/schema.js)
  phrase   cómo se lee en una frase; {spell} es el hechizo de la regla,
           {value} el número, {aura} el efecto y {talent} el talento. Las de
           "boolean" llevan además phraseFalse, para cuando valen false
  check    la función
*/

const CONDITIONS = {
  remainsBelow: {
    type: "number", unit: "s", label: "Al efecto en el jefe le queda menos de",
    phrase: "a {spell} le quedan menos de {value} s en el jefe",
    check: (st, rule, v) => st.remains(rule.cast) < v,
  },
  remainsAbove: {
    type: "number", unit: "s", label: "Al efecto en el jefe le queda más de",
    phrase: "a {spell} le quedan más de {value} s en el jefe",
    check: (st, rule, v) => st.remains(rule.cast) > v,
  },
  missing: {
    type: "boolean", label: "El jefe no tiene el efecto",
    phrase: "el jefe no tiene {spell}", phraseFalse: "el jefe tiene {spell}",
    check: (st, rule, v) => (st.remains(rule.cast) <= 0) === v,
  },
  buff: {
    type: "aura", label: "Tienes el efecto",
    phrase: "tienes {aura}",
    check: (st, rule, v) => st.hasAura(v),
  },
  noBuff: {
    type: "aura", label: "No tienes el efecto",
    phrase: "no tienes {aura}",
    check: (st, rule, v) => !st.hasAura(v),
  },
  manaBelow: {
    type: "number", unit: "%", label: "Tu maná está por debajo de",
    phrase: "tu maná está por debajo del {value} %",
    check: (st, rule, v) => st.manaPercent() < v,
  },
  manaAbove: {
    type: "number", unit: "%", label: "Tu maná está por encima de",
    phrase: "tu maná está por encima del {value} %",
    check: (st, rule, v) => st.manaPercent() > v,
  },
  healthBelow: {
    type: "number", unit: "%", label: "Tu vida está por debajo de",
    phrase: "tu vida está por debajo del {value} %",
    check: (st, rule, v) => st.healthPercent() < v,
  },
  healthAbove: {
    type: "number", unit: "%", label: "Tu vida está por encima de",
    phrase: "tu vida está por encima del {value} %",
    check: (st, rule, v) => st.healthPercent() > v,
  },
  targetHealthBelow: {
    type: "number", unit: "%", label: "La vida del jefe está por debajo de",
    phrase: "la vida del jefe está por debajo del {value} %",
    check: (st, rule, v) => st.targetHealthPercent() < v,
  },
  targetHealthAbove: {
    type: "number", unit: "%", label: "La vida del jefe está por encima de",
    phrase: "la vida del jefe está por encima del {value} %",
    check: (st, rule, v) => st.targetHealthPercent() > v,
  },
  timeToDieAbove: {
    type: "number", unit: "s", label: "Al jefe le quedan más de",
    phrase: "al jefe le quedan más de {value} s de vida",
    check: (st, rule, v) => st.timeToDie() > v,
  },
  timeToDieBelow: {
    type: "number", unit: "s", label: "Al jefe le quedan menos de",
    phrase: "al jefe le quedan menos de {value} s de vida",
    check: (st, rule, v) => st.timeToDie() < v,
  },
  // El nivel cambia qué conviene (Inmolar deja de merecer la pena a cierto
  // nivel, un talento llega a otro). Si el registro no lo trae, la regla se
  // da por buena: mejor pedir de más que callar un fallo.
  levelBelow: {
    type: "number", initial: 30, label: "Tu nivel es menor que",
    phrase: "tu nivel es menor que {value}",
    check: (st, rule, v) => st.level() === null || st.level() < v,
  },
  levelAbove: {
    type: "number", initial: 30, label: "Tu nivel es mayor que",
    phrase: "tu nivel es mayor que {value}",
    check: (st, rule, v) => st.level() === null || st.level() > v,
  },
  // Talentos: los apunta el addon en el juego. En una visita de antes de
  // apuntarlos no se saben, y la regla se da por buena (como el nivel).
  talent: {
    type: "talent", label: "Tienes el talento",
    phrase: "tienes el talento {talent}",
    check: (st, rule, v) => st.hasTalent(v) !== false,
  },
  noTalent: {
    type: "talent", label: "No tienes el talento",
    phrase: "no tienes el talento {talent}",
    check: (st, rule, v) => st.hasTalent(v) !== true,
  },
};

// Si todas las condiciones de la regla se cumplen en este estado.
function conditionsMet(state, rule) {
  for (const [name, value] of Object.entries(rule.when || {})) {
    if (!CONDITIONS[name].check(state, rule, value)) return false;
  }
  return true;
}

// Las condiciones que miran el efecto del propio hechizo sobre el jefe:
// para ellas el hechizo necesita "duration".
const NEEDS_DURATION = ["remainsBelow", "remainsAbove", "missing"];

module.exports = { CONDITIONS, NEEDS_DURATION, conditionsMet };
