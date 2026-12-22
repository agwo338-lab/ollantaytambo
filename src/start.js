// The site the page opens at when its address names none. Set here, not by
// the order of SITES (src/shared/config.js), which every bake reads: a change
// there would relight all the sites. Imported first (src/main.js), so the
// address holds the site before anything asks for it.
export const START_SITE = 'machu-picchu';

if (typeof location !== 'undefined') {
  const url = new URL(location.href);
  if (!url.searchParams.get('site')) {
    url.searchParams.set('site', START_SITE);
    history.replaceState(history.state, '', url);
  }
}
