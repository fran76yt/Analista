/*
Hora de cada línea
==================

Cada línea empieza por la fecha y la hora, separadas del evento por dos
espacios:

  11/24/2026 22:02:36.2231  ZONE_CHANGE,...

Es la hora local del PC que jugaba. Se convierte a segundos (con decimales)
desde 1970 para poder restar, y se guarda también el texto "AAAA-MM-DD hh:mm"
para enseñarlo sin depender de la zona horaria de quien ejecute el
analizador. Los clientes antiguos no ponían el año; entonces se usa el actual.
*/

const STAMP = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))? (\d{1,2}):(\d{2}):(\d{2})\.(\d+)$/;

const pad = (n) => String(n).padStart(2, "0");

// { seconds, label } o null si el texto no es una hora del registro.
function parseStamp(text) {
  const m = STAMP.exec(text);
  if (!m) return null;
  const [, month, day, year, hour, minute, second, fraction] = m;
  const y = year ? Number(year) : new Date().getFullYear();
  const ms = Math.round(Number("0." + fraction) * 1000);
  const date = new Date(y, Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second), ms);
  return {
    seconds: date.getTime() / 1000,
    label: `${y}-${pad(month)}-${pad(day)} ${pad(hour)}:${minute}`,
  };
}

module.exports = { parseStamp };
