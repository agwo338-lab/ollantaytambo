import { flightScale } from './player/physics.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

export function formatMoment(m) {
  const h = Math.floor(m.solarHours);
  const min = Math.round((m.solarHours - h) * 60);
  return `${m.day} ${MONTHS[m.month - 1]} ${m.year} (${m.calendar === 'julian' ? 'Julian' : 'Gregorian'}), ` +
    `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')} local solar time`;
}

// toLonLat: the drawn frame's (x, z) to degrees; boost: the flight speed's
// factor away from the sites (flightBoost in src/player/physics.js).
export function updateHud(el, player, toLonLat, boost = 1) {
  const { x, y, z } = player.position;
  const { lat, lon } = toLonLat(x, z);
  const mode = player.flying ? `Flying ×${flightScale(player.flyScale, boost).toFixed(boost > 1.05 ? 1 : 2)}` : player.sprinting ? 'Sprinting' : 'Walking';
  const text = `${mode} · ${y.toFixed(0)} m · ${Math.abs(lat).toFixed(5)}° S ${Math.abs(lon).toFixed(5)}° W`;
  // Only touch the DOM when the text changes: a write per frame costs layout.
  if (el.textContent !== text) el.textContent = text;
}
