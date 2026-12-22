// Publishes encyclopedia/**/*.md as static HTML with the site, at
// /encyclopedia/<article>.html (README.md becomes index.html). Articles sit in
// subfolders by subject (a site, the Inca, the model) but publish flat, so
// their names must be unique; links between them are rewritten to match.
// Images an article embeds (`![alt](figures/x.svg "caption")`, a relative
// path) publish flat too, at /encyclopedia/figures/<name>, so their names
// must be unique as well; an image alone in its paragraph becomes a figure,
// its title the caption. A Vite plugin: the dev server renders articles and
// serves their images on request; the build emits them as files.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';
import MarkdownIt from 'markdown-it';
import footnote from 'markdown-it-footnote';

const DIR = new URL('../encyclopedia/', import.meta.url);

const md = new MarkdownIt({ html: false, linkify: true, typographer: false }).use(footnote);
// Links between articles point at the rendered pages.
const defaultLink = md.renderer.rules.link_open ?? ((tokens, i, options, env, self) => self.renderToken(tokens, i, options));
md.renderer.rules.link_open = (tokens, i, options, env, self) => {
  const href = tokens[i].attrGet('href');
  if (href && !/^[a-z]+:/i.test(href)) {
    tokens[i].attrSet('href', href
      .replace(/^(?:\.\.\/)?(?:[\w-]+\/)?README\.md/, 'index.html')
      .replace(/^(?:\.\.\/)?(?:[\w-]+\/)?([\w-]+)\.md(?=#|$)/, '$1.html'));
  } else if (href) {
    tokens[i].attrSet('rel', 'noopener');
  }
  return defaultLink(tokens, i, options, env, self);
};
// Images: relative sources point at the published figures; an image alone in
// its paragraph is a figure with its title as the caption, linked to the
// image at full size.
const IMAGE = /\.(svg|png|jpe?g|webp)$/i;
const figureSrc = (src) => {
  if (!src || /^[a-z]+:|^\//i.test(src)) return src;
  if (!images().has(basename(src))) throw new Error(`encyclopedia: image ${src} not found under encyclopedia/`);
  return `figures/${basename(src)}`;
};
md.core.ruler.push('figures', (state) => {
  const t = state.tokens;
  for (let i = 1; i + 1 < t.length; i++) {
    if (t[i].type !== 'inline' || t[i - 1].type !== 'paragraph_open' || t[i + 1].type !== 'paragraph_close') continue;
    const kids = t[i].children ?? [];
    if (kids.length !== 1 || kids[0].type !== 'image') continue;
    kids[0].meta = { figure: true };
    t[i - 1].hidden = true; t[i + 1].hidden = true;
  }
});
md.renderer.rules.image = (tokens, i, options, env, self) => {
  const tk = tokens[i], src = figureSrc(tk.attrGet('src')), alt = self.renderInlineAsText(tk.children, options, env), title = tk.attrGet('title');
  const e = md.utils.escapeHtml;
  const img = `<img src="${e(src)}" alt="${e(alt)}" loading="lazy" />`;
  if (!tk.meta?.figure) return img;
  return `<figure><a href="${e(src)}">${img}</a>${title ? `<figcaption>${e(title)}</figcaption>` : ''}</figure>\n`;
};

const STYLE = `
  body { margin: 0; background: #f4eee1; color: #1b1512; font: 17px/1.6 Georgia, 'Times New Roman', serif; }
  header { background: #1b1512; color: #f1e7d4; font: 14px/1.4 system-ui, sans-serif; padding: 0 1.2rem; line-height: 40px; }
  header a { color: inherit; text-decoration: none; margin-right: 1.2rem; }
  main { max-width: 46rem; margin: 0 auto; padding: 1.5rem 1.2rem 4rem; }
  h1 { font-weight: normal; font-size: 2rem; border-bottom: 1px solid #c8c0b2; padding-bottom: .3rem; }
  h2 { font-weight: normal; font-size: 1.45rem; border-bottom: 1px solid #ddd6ca; margin-top: 2rem; }
  h3 { font-size: 1.1rem; }
  a { color: #96202a; }
  table { border-collapse: collapse; font-size: .9rem; margin: 1rem 0; }
  th, td { border: 1px solid #ccc4b6; padding: .3rem .5rem; vertical-align: top; text-align: left; }
  th { background: #ebe5da; }
  code { font-size: .88em; background: #ebe5da; padding: 0 .2em; }
  pre code { display: block; padding: .6rem; overflow-x: auto; }
  .footnotes { font-size: .9rem; }
  figure { margin: 1.5rem 0; }
  figure img { display: block; width: 100%; height: auto; border: 1px solid #ddd6ca; background: #fff; }
  figcaption { font-size: .88rem; line-height: 1.45; color: #444; margin-top: .45rem; }
`;

/** Article slug → path under encyclopedia/, README included. */
function index() {
  const out = new Map();
  const walk = (rel) => {
    for (const f of readdirSync(new URL(rel, DIR))) {
      if (statSync(new URL(rel + f, DIR)).isDirectory()) walk(`${rel}${f}/`);
      else if (f.endsWith('.md')) {
        const slug = f.slice(0, -3);
        if (out.has(slug)) throw new Error(`encyclopedia: two articles named ${slug}`);
        out.set(slug, rel + f);
      }
    }
  };
  walk('');
  return out;
}

/** Image file name → path under encyclopedia/ (published flat, at figures/<name>). */
function images() {
  const out = new Map();
  const walk = (rel) => {
    for (const f of readdirSync(new URL(rel, DIR))) {
      if (statSync(new URL(rel + f, DIR)).isDirectory()) walk(`${rel}${f}/`);
      else if (IMAGE.test(f)) {
        if (out.has(f)) throw new Error(`encyclopedia: two images named ${f}`);
        out.set(f, rel + f);
      }
    }
  };
  walk('');
  return out;
}
const MIME = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };

/** Slugs of the articles, without extension, README included. */
export function articles() {
  return [...index().keys()];
}

/** One article as a standalone HTML page. */
export function renderArticle(slug) {
  let source = readFileSync(new URL(index().get(slug), DIR), 'utf8');
  // The index's style guide is for contributors, not readers.
  if (slug === 'README') source = source.split(/^## Style guide$/m)[0];
  const title = (source.match(/^#\s+(.+)$/m)?.[1] ?? slug).trim();
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${md.utils.escapeHtml(title)} — Tawantinsuyu</title>
<style>${STYLE}</style>
</head>
<body>
<header><a href="../index.html">Reconstruction</a><a href="index.html">Encyclopedia</a></header>
<main>
${md.render(source)}
</main>
</body>
</html>
`;
}

const fileName = (slug) => (slug === 'README' ? 'index.html' : `${slug}.html`);

export function encyclopediaPlugin() {
  return {
    name: 'encyclopedia',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const fig = req.url?.match(/^\/encyclopedia\/figures\/([^/?#]+)/);
        if (fig) {
          const path = images().get(decodeURIComponent(fig[1]));
          if (!path) return next();
          res.setHeader('Content-Type', MIME[path.split('.').pop().toLowerCase()]);
          res.end(readFileSync(new URL(path, DIR)));
          return;
        }
        const m = req.url?.match(/^\/encyclopedia\/([\w-]*?)(?:\.html)?\/?(?:[?#].*)?$/);
        if (!m) return next();
        const slug = !m[1] || m[1] === 'index' ? 'README' : m[1];
        if (!articles().includes(slug)) return next();
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(renderArticle(slug));
      });
    },
    generateBundle() {
      for (const slug of articles()) {
        this.emitFile({ type: 'asset', fileName: `encyclopedia/${fileName(slug)}`, source: renderArticle(slug) });
      }
      for (const [name, path] of images()) this.emitFile({ type: 'asset', fileName: `encyclopedia/figures/${name}`, source: readFileSync(new URL(path, DIR)) });
    },
  };
}
