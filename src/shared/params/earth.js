// The Earth's curvature as the viewer draws it (src/render/bakedMaterial.js):
// every baked vertex is lowered by d² (1 − k) / 2R below the camera's
// horizontal plane, d its horizontal distance from the camera, so that
// distant ridges stand where an observer sees them. Scenes are built flat in
// local frames; over a site's tile the drop is under 2 m, over a region's
// 30–50 km it reaches 60–140 m. Physics, collision and picking stay flat.
// And the haze that the viewer lays over distant ground. Both are applied at
// display time only: the bake's traced light does not depend on them (they
// are kept out of SKY, which the bake's light cache is keyed on).
import { p } from './schema.js';

export const EARTH = {
  title: 'Earth curvature',
  radius: p('Mean radius of the Earth', 6371008.8, 'm', 'sourced', 'moritz2000',
    'The mean radius R1 = (2a + b)/3 of the GRS80 ellipsoid. At 13° S the radius of curvature varies between 6,336 and 6,379 km with the bearing; the mean is used for every bearing.'),
  refraction: p('Coefficient of terrestrial refraction', 0.13, '', 'sourced', 'hirt2010',
    'The ratio of the Earth\'s radius to that of a ray\'s path; light bending over the curve makes the effective radius R/(1 − k). 0.13 is the standard value used in levelling and survey (after Gauss); measured values range from below 0 near hot ground at midday to above 0.2 under inversions, so the drop at 30 km lies between about 60 and 75 m.'),
};

export const HAZE = {
  title: 'Haze',
  visualRange: p('Visual range of the haze', 80000, 'm', 'choice', null,
    'The distance at which a dark ridge keeps 2% of its contrast against the horizon sky; the viewer fades the ground\'s light towards the horizon\'s radiance by 1 − exp(−3.912 d / range) along the line of sight (Koschmieder\'s law). Chosen for a clear dry-season morning, the same judgement as the turbidity: ridges 10 km off keep about 60% of their contrast, Machu Picchu\'s mountains seen from Ollantaytambo (30 km) about 23%. No visibility record for the valley has been found.'),
};
