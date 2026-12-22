// The door to the map (M): what the page holds of it until it is first
// opened. The map's code and files are fetched then, or ahead of it once the
// scene has come in and the browser is idle; between openings nothing runs.
// Opening and closing fade over the scene, and `covers(true)` says when the
// map hides it whole, so that the scene need not be drawn under it.
export function createMapDoor(root, { covers, onError, ...options }) {
  let open = false, map = null, coming = null, timer = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const load = () => (coming ??= import('./andesMap.js').then((m) => (map = m.createAndesMap(root, options))).catch((e) => { coming = null; throw e; }));
  const fade = () => (still.matches ? 0 : parseFloat(getComputedStyle(root).transitionDuration) * 1000);

  return {
    get open() { return open; },
    show() {
      open = true;
      clearTimeout(timer);
      root.hidden = false;
      const begin = () => {
        if (!open) return;
        map.show();
        root.offsetWidth; // so that the fade starts from nothing
        root.classList.add('shown');
        timer = setTimeout(() => covers(true), fade() + 50);
      };
      if (map) begin(); else load().then(begin, (e) => { console.error(e); if (open) onError(); });
    },
    hide() {
      open = false;
      clearTimeout(timer);
      map?.hide();
      covers(false);
      root.classList.remove('shown');
      timer = setTimeout(() => { root.hidden = true; }, fade());
    },
    /** Fetches the map's code and files ahead of its first opening, into the browser's cache. */
    prefetch() {
      if (!coming && !navigator.connection?.saveData) import('./andesMap.js').then((m) => m.prefetch()).catch(() => {});
    },
    look: (...at) => map?.look(...at),
    markOf: (id) => map?.markOf(id),
  };
}
