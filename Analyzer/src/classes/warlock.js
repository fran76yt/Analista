/*
Bruja
=====

Lo que el analizador necesita saber de la clase, solo como datos: las
comprobaciones (checks/) son las mismas para todas y leen de aquí qué mirar.

Los hechizos van por ID, con todos sus rangos, porque el nombre cambia con el
idioma del juego. Son los de WoW Forever (contenido clásico), comprobados en
el registro y en Wowhead Forever; Maldición de los Elementos lleva además el
ID propio de Forever (440892).

  dots       efectos que hay que mantener sobre el objetivo. Solo se juzgan
             los que el personaje ha usado en esa visita: si alguien no lleva
             Inmolar en su rotación, no se le pide.
  channels   hechizos canalizados y lo que dura su canalización: mientras
             dura, el personaje está ocupado aunque no lance nada más.
  manaRegen  hechizos con los que la clase recupera maná sin beber.
  advice     consejos que acompañan a cada comprobación cuando falla.
*/

const ids = (...list) => list;

module.exports = {
  key: "WARLOCK",
  name: "Bruja",
  resource: "mana",
  hasPet: true,

  // Hechizos que solo tiene esta clase: con ellos se reconoce al personaje.
  signature: ids(
    172, 6222, 6223, 7648, 11671, 11672, 25311,          // Corrupción
    686, 695, 705, 1088, 1106, 7641, 11659, 11660, 11661, 25307,   // Descarga de las Sombras
    1454, 1455, 1456, 11687, 11688, 11689,               // Transfusión de vida
    688, 697, 712, 691,                                  // invocar diablillo, abisario, súcubo, manáfago
    687, 696, 706, 1086, 11733, 11734, 11735,            // piel y armadura demoníaca
  ),

  dots: [
    { key: "corruption", name: "Corrupción", ids: ids(172, 6222, 6223, 7648, 11671, 11672, 25311) },
    { key: "agony", name: "Maldición de agonía", ids: ids(980, 1014, 6217, 11711, 11712, 11713) },
    { key: "immolate", name: "Inmolar", ids: ids(348, 707, 1094, 2941, 11665, 11667, 11668, 25309) },
    { key: "siphon", name: "Succionar vida", ids: ids(18265, 18879, 18880, 18881) },
    { key: "elements", name: "Maldición de los Elementos", ids: ids(1490, 11721, 11722, 440892) },
    { key: "shadow", name: "Maldición de las Sombras", ids: ids(17862, 17937) },
    { key: "recklessness", name: "Maldición de temeridad", ids: ids(704, 7658, 7659, 11717) },
  ],

  channels: [
    { name: "Drenar vida", seconds: 5, ids: ids(689, 699, 709, 7651, 11699, 11700) },
    { name: "Drenar alma", seconds: 15, ids: ids(1120, 8288, 8289, 11675) },
    { name: "Drenar maná", seconds: 5, ids: ids(5138, 6226, 11703, 11704) },
    { name: "Canalizar salud", seconds: 10, ids: ids(755, 3698, 3699, 3700, 11693, 11694, 11695) },
    { name: "Lluvia de Fuego", seconds: 8, ids: ids(5740, 6219, 11677, 11678) },
    { name: "Fuego infernal", seconds: 15, ids: ids(1949, 11683, 11684) },
  ],

  manaRegen: [
    { name: "Transfusión de vida", ids: ids(1454, 1455, 1456, 11687, 11688, 11689) },
  ],

  advice: {
    mana: "Usa Transfusión de vida antes de quedarte a cero, cuando te sobre vida: Drenar vida y el diablillo te la devuelven. Si vas justo de maná, la varita entre DoT y DoT gasta menos.",
    dots: "Vuelve a ponerlo en cuanto caiga. En peleas largas los DoTs son la mayor parte de tu daño.",
    activity: "Entre DoT y DoT, lanza Descarga de las Sombras, Drenar vida o la varita: cada segundo sin lanzar nada es daño perdido.",
    pet: "Vuelve a invocar al diablillo en cuanto muera: hace una parte importante de tu daño.",
  },
};
