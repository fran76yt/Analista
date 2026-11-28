/*
Una regla en palabras
=====================

"Corrupción, cuando a Corrupción le quedan menos de 1 s en el jefe y al jefe
le quedan más de 9 s de vida". Las frases salen de la tabla de condiciones
(conditions.js), la misma que usa el editor de la aplicación para las suyas.
Trabaja con la rotación tal cual está en el archivo (sin comprobar), porque
la usa el importador con reglas que pueden estar a medias.
*/

const { CONDITIONS } = require("./conditions");

const nf = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

const fill = (template, vars) => template.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ""));

const nameIn = (map, key) => (map && map[key] && map[key].name) || key;

function describeCondition(raw, rule, name, value) {
  const cond = CONDITIONS[name];
  if (!cond) return `${name} = ${value}`;
  const template = cond.type === "boolean" && value === false ? cond.phraseFalse : cond.phrase;
  return fill(template, {
    spell: nameIn(raw.spells, rule.cast),
    aura: nameIn(raw.auras, value),
    talent: nameIn(raw.talents, value),
    value: typeof value === "number" ? nf.format(value) : value,
  });
}

// Las frases de las condiciones de la regla, unidas con comas e "y".
function describeWhen(raw, rule) {
  const parts = Object.entries(rule.when || {}).map(([n, v]) => describeCondition(raw, rule, n, v));
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} y ${parts[parts.length - 1]}`;
}

function describeRule(raw, rule) {
  const when = describeWhen(raw, rule);
  const spell = nameIn(raw.spells, rule.cast);
  return when ? `${spell}, cuando ${when}` : `${spell}, siempre`;
}

module.exports = { describeRule, describeWhen, describeCondition };
