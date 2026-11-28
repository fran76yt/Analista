/*
Cómo estaba todo en cada momento de la pelea
============================================

Para saber qué tocaba pulsar hay que saber cómo estaban las cosas justo
antes: qué efectos tenía el jefe y cuánto les quedaba, qué efectos tenías
tú, tu maná y tu vida, la vida del jefe y qué hechizos estaban en
reutilización. Todo sale del registro:

  * efectos sobre el jefe: SPELL_AURA_APPLIED / REFRESH los ponen con la
    duración de la rotación (la del rango, si cambia); REMOVED los quita;
  * tus efectos: las auras que recibes;
  * maná, vida, nivel y vida del jefe: el registro avanzado (cada línea trae
    el estado de una unidad);
  * reutilización: cuándo lanzaste cada hechizo por última vez;
  * talentos: no cambian en la visita; vienen del historial que apunta el
    addon (talents/load.js), si lo hay.

El estado se construye recorriendo los eventos en orden (apply), y at(t) da
una foto del momento t con las preguntas que hacen las condiciones.

Los efectos guardan su historia (cuándo se pusieron y cuándo se quitaron),
no solo cómo están ahora: el margen de reacción pregunta por un momento un
poco anterior, y la foto de ese momento no debe ver un efecto que se quitó
después. Maná y vida son el último valor conocido: cambian poco en un
segundo.

Lo que le queda de vida al jefe se sabe mirando "hacia el futuro": a qué
hora murió. Es lo que permite decir que no merecía la pena poner un DoT que
no iba a llegar a hacer daño.
*/

const MANA = 0;

// Historia de un efecto: tramos { from, until, removedAt } en orden.
function createTimeline() {
  const spans = [];
  return {
    put(t, until) { spans.push({ from: t, until, removedAt: undefined }); },
    remove(t) {
      const last = spans[spans.length - 1];
      if (last && last.removedAt === undefined) last.removedAt = t;
      else spans.push({ from: -Infinity, until: t, removedAt: t });   // estaba de antes de empezar
    },
    // Lo que le quedaba en el momento t, tal y como se veía entonces.
    remainsAt(t) {
      let span = null;
      for (const s of spans) if (s.from <= t) span = s;
      if (!span || (span.removedAt !== undefined && span.removedAt <= t)) return 0;
      return Math.max(0, span.until - t);
    },
  };
}

function createState({ fight, player, rotation, talents = null }) {
  const boss = fight.bossGuid;
  const debuffs = new Map();       // clave del hechizo -> historia sobre el jefe
  const myAuras = new Map();       // clave de "auras" -> historia sobre ti
  const lastCast = new Map();      // clave del hechizo -> última vez que lo lanzaste
  let mana = 1;
  let health = 1;
  let targetHealth = 1;
  let level = null;                // null: el registro aún no lo ha dicho

  const timeline = (map, key) => {
    if (!map.has(key)) map.set(key, createTimeline());
    return map.get(key);
  };

  function track(ev, line, duration) {
    if (ev.type === "SPELL_AURA_APPLIED" || ev.type === "SPELL_AURA_REFRESH") line.put(ev.t, ev.t + duration);
    else if (ev.type === "SPELL_AURA_REMOVED") line.remove(ev.t);
  }

  function trackSample(a) {
    if (a.unit === player.guid) {
      if (a.maxHp > 0) health = a.hp / a.maxHp;
      if (a.powerType === MANA && a.maxPower > 0) mana = a.power / a.maxPower;
      if (a.level > 0) level = a.level;
    } else if (a.unit === boss && a.maxHp > 0) {
      targetHealth = a.hp / a.maxHp;
    }
  }

  // Pone al día el estado con un evento.
  function apply(ev) {
    if (ev.adv) trackSample(ev.adv);
    if (!ev.spell || !ev.src) return;
    const own = ev.src.guid === player.guid;
    const spellKey = rotation.spellById.get(ev.spell.id);
    if (own && spellKey && ev.dst.guid === boss) {
      const spell = rotation.spells.get(spellKey);
      track(ev, timeline(debuffs, spellKey), spell.durationById.get(ev.spell.id) || spell.duration);
    }
    if (own && spellKey && ev.type === "SPELL_CAST_SUCCESS") lastCast.set(spellKey, ev.t);
    const auraKey = rotation.auraById.get(ev.spell.id);
    // Tus efectos no traen duración en la rotación: se dan por puestos hasta que se quitan.
    if (auraKey && ev.dst.guid === player.guid) track(ev, timeline(myAuras, auraKey), Infinity);
  }

  // Foto del momento t: lo que preguntan las condiciones (conditions.js).
  function at(t) {
    return {
      remains: (key) => (debuffs.has(key) ? debuffs.get(key).remainsAt(t) : 0),
      hasAura: (key) => myAuras.has(key) && myAuras.get(key).remainsAt(t) > 0,
      manaPercent: () => 100 * mana,
      healthPercent: () => 100 * health,
      targetHealthPercent: () => 100 * targetHealth,
      level: () => level,
      // null si no se saben los talentos de la visita; si no, si tienes ese.
      hasTalent: (key) => (talents ? rotation.talents.get(key).ids.some((id) => talents.ranks.get(id) > 0) : null),
      timeToDie: () => (fight.bossDeath ? fight.bossDeath - t : Infinity),
      ready: (key) => {
        const cd = rotation.spells.get(key).cooldown;
        return !cd || !lastCast.has(key) || t - lastCast.get(key) >= cd;
      },
    };
  }

  return { apply, at };
}

module.exports = { createState, createTimeline };
