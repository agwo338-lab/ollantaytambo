// The site the page opens at when its address names none. Set here, not by
// the order of SITES (src/shared/config.js), which every bake reads: a change
// there would relight all the sites. startPlugin (tools/early.mjs) writes it
// into the page's head, ahead of every module: which of those runs first is
// the bundler's choice, and SITE is read from the address as one loads.
export const START_SITE = 'machu-picchu';

export function openAt(site) {
  const url = new URL(location.href);
  if (url.searchParams.get('site')) return;
  url.searchParams.set('site', site);
  history.replaceState(history.state, '', url);
}
