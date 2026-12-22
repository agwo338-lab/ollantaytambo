// Starts the first downloads from the page itself. The scene's files are
// asked for by the program, so the line would lie idle until that has come
// in and run (and asked for the manifests, and read them). This Vite plugin
// writes a small script into the built index.html that starts the worker
// (src/fetchWorker.js) on the files the site asked for needs first, and names
// its manifests to the browser; src/files.js takes over from there. The dev
// server goes without.
import { existsSync, readFileSync } from 'node:fs';
import { regionOf, SITE_IDS } from '../src/shared/config.js';

const manifestOf = (id) => {
  const file = new URL(`../baked/${id}/manifest.json`, import.meta.url);
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
};

// Runs in the page. `sites`: { id: { files: [[url, size]], modules: [url] } }, the default site first.
function start(sites, code) {
  const query = new URLSearchParams(location.search), ids = Object.keys(sites);
  if (query.get('moment') || query.get('terrain') || typeof Worker === 'undefined') return;
  const { files, modules } = sites[query.get('site')] ?? sites[ids[0]];
  for (const href of modules) document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href }));
  const worker = new Worker(code), told = [];
  worker.onmessage = (e) => told.push(e);
  const at = files.map(([url, size]) => ({ url: new URL(url, document.baseURI).href, size }));
  for (const f of at) worker.postMessage(f);
  window.__early = { worker, told, files: at };
}

export function earlyPlugin() {
  return {
    name: 'early-files',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const files = Object.values(bundle);
        const asset = (path) => files.find((f) => f.type === 'asset' && f.originalFileNames?.includes(path))?.fileName;
        const code = files.find((f) => /fetchWorker-[^/]*\.js$/.test(f.fileName))?.fileName;
        const sites = {};
        for (const id of SITE_IDS) {
          const region = regionOf(id), home = manifestOf(id), corridor = region && manifestOf(region.id);
          if (!home) continue;
          // As createWorld does (src/world.js): the site's required groups and the corridor.
          const groups = [...home.moments[0].groups.filter((g) => g.required), ...(corridor?.moments[0].groups ?? [])];
          sites[id] = {
            files: groups.map((g) => [asset(`baked/${g.file}`), g.bytes]),
            modules: (region ? [...region.members, region.id] : [id]).map((m) => files.find((f) => f.type === 'chunk' && f.facadeModuleId?.endsWith(`/baked/${m}/manifest.json`))?.fileName).filter(Boolean),
          };
          if (sites[id].files.some(([url]) => !url)) throw new Error(`early files: a file of ${id} is not in the build`);
        }
        if (!code || !Object.keys(sites).length) return html;
        return { html, tags: [{ tag: 'script', injectTo: 'head', children: `(${start})(${JSON.stringify(sites)}, ${JSON.stringify(code)})` }] };
      },
    },
  };
}
