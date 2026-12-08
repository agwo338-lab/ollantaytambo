import { sceneToLonLat } from './shared/config.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

export function formatMoment(m) {
  const h = Math.floor(m.solarHours);
  const min = Math.round((m.solarHours - h) * 60);
  return `${m.day} ${MONTHS[m.month - 1]} ${m.year} (${m.calendar === 'julian' ? 'Julian' : 'Gregorian'}), ` +
    `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')} local solar time`;
}

export function updateHud(el, player) {
  const { x, y, z } = player.position;
  const { lat, lon } = sceneToLonLat(x, z);
  const mode = player.flying ? `Flying ×${player.flyScale.toFixed(2)}` : player.sprinting ? 'Sprinting' : 'Walking';
  const text = `${mode} · ${y.toFixed(0)} m · ${Math.abs(lat).toFixed(5)}° S ${Math.abs(lon).toFixed(5)}° W`;
  // Only touch the DOM when the text changes: a write per frame costs layout.
  if (el.textContent !== text) el.textContent = text;
}
