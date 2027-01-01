// Filtro de bots para los formularios de contacto (ver api/lead.js).
// Calibrado con los registros de 2026: nombres y comentarios de letras al azar
// ("qXvRtLmPzKwBnYcD") que entraron por el formulario de Torre Altius.
// Solo marca lo evidente: ante la duda, el lead pasa.

const MIN_MS = 2500;

// Una sola palabra larga, con mayúsculas y minúsculas revueltas.
// "MariaFernandaLopez" (palabras pegadas) no cuenta: es una persona sin espacios.
function alAzar(valor) {
  const s = String(valor || '').trim();
  if (!/^[A-Za-z]{9,}$/.test(s)) return false;
  if (/^(?:[A-Z][a-z]+)+$/.test(s)) return false;
  return /[a-z][A-Z]/.test(s) && (s.match(/[A-Z]/g) || []).length >= 3;
}

// Devuelve el motivo, o '' si el registro parece de una persona.
// Las páginas viejas en caché no mandan "sitio_web" ni "ms": esas pruebas se omiten.
function motivoSpam(lead) {
  const l = lead || {};
  if (String(l.sitio_web || '').trim()) return 'trampa';
  const ms = Number(l.ms);
  if (l.ms != null && Number.isFinite(ms) && ms >= 0 && ms < MIN_MS) return 'rapido';
  if (alAzar(l.name) || alAzar(l.comments)) return 'al_azar';
  return '';
}

module.exports = { motivoSpam, alAzar };
