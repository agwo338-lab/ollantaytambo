// The reading panel (Q): an encyclopedia article in a frame on the left of
// the screen. Articles are same-origin pages built by tools/encyclopedia.mjs,
// so they keep their own styling and footnotes; links between articles stay
// in the panel, other links open in a new tab, and the link back to the
// reconstruction is dropped.

export const articleUrl = (slug) => `encyclopedia/${slug}.html`;

/**
 * @param panel the panel element; body gets class `reading` while it is open
 * @param frame the iframe inside it
 * @param onKey keydown handler for keys pressed while the frame has focus
 */
export function createReader(panel, frame, onKey) {
  const app = new URL('./', location.href);
  const encyclopedia = new URL('encyclopedia/', app);
  let slug = null;

  frame.addEventListener('load', () => {
    const doc = frame.contentDocument;
    if (!doc) return;
    for (const a of doc.querySelectorAll('a[href]')) {
      const url = new URL(a.getAttribute('href'), doc.baseURI);
      if (url.origin !== location.origin) {
        a.target = '_blank';
        a.rel = 'noopener';
      } else if (!url.pathname.startsWith(encyclopedia.pathname)) {
        a.remove(); // the reconstruction itself
      }
    }
    doc.addEventListener('keydown', onKey);
  });

  return {
    get open() { return document.body.classList.contains('reading'); },
    /**
     * Shows the article `next`, replacing the page in place. Unless `fresh`,
     * an article the reader reached by a link stays until `next` changes.
     */
    show(next, fresh = false) {
      document.body.classList.add('reading');
      const current = frame.contentWindow?.location.pathname.endsWith(`/${articleUrl(next)}`);
      if (next === slug && (!fresh || current)) return;
      slug = next;
      // replace() keeps the panel's pages out of the tab's history.
      const url = new URL(articleUrl(slug), location.href).href;
      if (frame.contentWindow && frame.getAttribute('src')) frame.contentWindow.location.replace(url);
      else frame.src = url;
    },
    close() {
      document.body.classList.remove('reading');
      // Keys go back to the scene, not the hidden frame.
      if (panel.contains(document.activeElement)) document.activeElement.blur();
    },
  };
}
