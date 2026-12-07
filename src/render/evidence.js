// Evidence overlay: tints the scene by how each part is known (the STATUS of
// src/shared/params/schema.js), toggled with U.

import { STATUS } from '../shared/params/schema.js';

// Display colours (sRGB), ordered from best to least evidenced.
export const EVIDENCE_COLORS = {
  measured: [0.27, 0.56, 0.86],
  sourced: [0.25, 0.69, 0.42],
  inferred: [0.90, 0.64, 0.20],
  choice: [0.82, 0.32, 0.55],
};

/** Fills `el` with a legend of the evidence classes. */
export function fillLegend(el) {
  for (const [key, label] of Object.entries(STATUS)) {
    const row = document.createElement('div');
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.style.background = `rgb(${EVIDENCE_COLORS[key].map((c) => Math.round(c * 255)).join(',')})`;
    row.append(chip, label);
    el.append(row);
  }
}
