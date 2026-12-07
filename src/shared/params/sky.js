// The clear sky of the model (src/shared/sky.js, after Preetham et al. 1999).
import { p } from './schema.js';

export const SKY = {
  title: 'Sky',
  turbidity: p('Atmospheric turbidity', 2.5, 'Linke-type T', 'choice', null,
    'Preetham et al. (1999) define T = 2 as very clear and T = 3 as clear. A dry-season morning at 2,850 m is taken as between the two; June haze from burning is an open question.'),
  skyToSun: p('Skylight on level ground relative to direct sun', 0.163, 'ratio of illuminances', 'choice', null,
    'Sets the sky\'s absolute brightness; the Preetham model supplies only its distribution and colour. The value keeps the calibration of the ground-cover model against Sentinel-2. No measurement for the valley has been found.'),
};
