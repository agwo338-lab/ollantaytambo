// Works cited only by terrain v2's parameters (the vegetation of
// src/shared/params/sites/machu-picchu/terrain2/) and by Machu Picchu's water
// and outdoor trappings. They live beside v2's
// code rather than in src/shared/sources.js so that the v1 bakes' inputs
// stay as they are (tools/bake/cache.mjs leaves terrain2 paths out of their
// hashes); they move into SOURCES when v2 becomes the default. The parameter
// list (tools/params-report.mjs) and the viewer's readout read both.

export const T2_SOURCES = {
  outworks2020: {
    kind: 'work',
    cite: 'Astete, Fernando; Bastante, José M. (eds.) (2020). *Machupicchu. Investigaciones interdisciplinarias*, vol. II. Lima: Ministerio de Cultura (sector list of the 2017 season, p. 238; the road and its posts, pp. 164 and 261); and openly licensed photographs of Intipunku and the Inca Bridge by Mx. Granger (CC0), Steve Fung (CC BY-SA 4.0), bobistraveling, Pavel Špindler (CC BY 3.0), MacJewell, beggs, kanjiroushi, pellaea (CC BY 2.0) and Bruno Girin (CC BY-SA 2.0).',
  },
  bingham1948: {
    kind: 'work',
    cite: 'Bingham, Hiram (1948). *Lost City of the Incas: The Story of Machu Picchu and its Builders*. New York: Duell, Sloan and Pearce. Pages after the 2002 reprint (London: Weidenfeld & Nicolson).',
  },
  bastanteFernandez2020: {
    kind: 'work',
    cite: 'Bastante, José M.; Fernández Flórez, Alicia (2020). "Avances de las investigaciones interdisciplinarias en Machupicchu". In Astete, F.; Bastante, J. M. (eds.), *Machupicchu. Investigaciones interdisciplinarias*, vol. I. Lima: Ministerio de Cultura, pp. 269–288.',
  },
  planMaestroShm: {
    kind: 'work',
    cite: 'SERNANP; Ministerio de Cultura (2024). *Plan Maestro del Santuario Histórico de Machupicchu*, diagnóstico y anexos: sistemas ecológicos del Santuario (Cuadro 2). Cusco. https://www.machupicchu.gob.pe/wp-content/uploads/2024/05/1-11-DIAGNOSTICO-Y-ANEXOS-PLAN-MAESTRO-DEL-SHM.pdf',
  },
  monteagudo2021: {
    kind: 'work',
    cite: 'Monteagudo, A. et al. (2021). "Diversidad, estructura y dinámica de dos parcelas permanentes en el Santuario Histórico de Machupicchu". *Q\'EUÑA* 12(1): 21–43. https://eprints.whiterose.ac.uk/179695/',
  },
  breon2002: {
    kind: 'work',
    cite: 'Bréon, F.-M., Maignan, F., Leroy, M. and Grant, I. (2002). "Analysis of hot spot directional signatures measured from space". *Journal of Geophysical Research* 107(D16): 4282. doi:10.1029/2001JD001094.',
  },
  campbellNorman1998: {
    kind: 'work',
    cite: 'Campbell, G. S. and Norman, J. M. (1998). *An Introduction to Environmental Biophysics*, 2nd ed., ch. 15 "Radiation fluxes in vegetation". New York: Springer. doi:10.1007/978-1-4612-1626-1.',
  },
  asner2014: {
    kind: 'work',
    cite: 'Asner, G. P. et al. (2014). "Landscape-scale changes in forest structure and functional traits along an Andes-to-Amazon elevation gradient". *Biogeosciences* 11: 843–856. doi:10.5194/bg-11-843-2014.',
  },
  fernandez2020: {
    kind: 'work',
    cite: 'Fernández Flórez, Alicia (2020). "Materialización del culto al agua a través de la arquitectura hidráulica en la llaqta de Machupicchu". In Astete, F.; Bastante, J. M. (eds.), *Machupicchu. Investigaciones interdisciplinarias*, vol. II. Lima: Ministerio de Cultura, pp. 321–336.',
  },
};
