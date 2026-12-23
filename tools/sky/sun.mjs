// The direction of the sun the bakes are lit with (Machu Picchu's; Ollantaytambo's
// is 0.06° away), as tools/bake.mjs takes it.
import { MOMENT, SITES } from '../../src/shared/config.js';
import { jdFromGregorianCalendar, jdFromJulianCalendar, sunAtApparentSolarTime } from '../../src/shared/sun.js';

export function sunDirection(site = SITES['machu-picchu']) {
  const jd0 = (MOMENT.calendar === 'julian' ? jdFromJulianCalendar : jdFromGregorianCalendar)(MOMENT.year, MOMENT.month, MOMENT.day);
  return sunAtApparentSolarTime({ jd0, solarHours: MOMENT.solarHours, ...site.origin }).direction;
}
