// Starts the first downloads from the page itself. The scene's files are
// asked for by the program, so the line would lie idle until that has come
// in and run (and asked for the manifests, and read them). This Vite plugin
// writes a small script into the built index.html that starts the worker
// (src/fetchWorker.js) on the files the site asked for needs first, and names
// its manifests to the browser; src/files.js takes over from there. The dev
// server goes without.
import { existsSync, readFileSync } from 'node:fs';
import { bakeDir, bakesV2, joinedMembers, joinedRegions, regionOf, SITE_IDS } from '../src/shared/config.js';
import { openAt, START_SITE } from '../src/start.js';

// A site's bake, with the default terrain where that is baked (as src/world.js chooses it).
const folderOf = (id) => [bakesV2(id), !bakesV2(id)].map((v2) => bakeDir(id, v2)).find((d) => existsSync(new URL(`../baked/${d}/manifest.json`, import.meta.url)));
const manifestOf = (id) => (folderOf(id) ? JSON.parse(readFileSync(new URL(`../baked/${folderOf(id)}/manifest.json`, import.meta.url), 'utf8')) : null);

// Runs in the page. `sites`: { id: { files: [[url, size]], modules: [url] } }, the site the page opens at first.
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

// The address holds the site before any module asks for it (src/start.js).
export function startPlugin() {
  return {
    name: 'start-site',
    transformIndexHtml: () => [{ tag: 'script', injectTo: 'head-prepend', children: `(${openAt})(${JSON.stringify(START_SITE)})` }],
  };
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
        for (const id of [START_SITE, ...SITE_IDS.filter((s) => s !== START_SITE)]) {
          const region = regionOf(id), home = manifestOf(id), corridor = region && manifestOf(region.id);
          if (!home) continue;
          // As createWorld does (src/world.js): the site's required groups and the corridor.
          const groups = [...home.moments[0].groups.filter((g) => g.required), ...(corridor?.moments[0].groups ?? []).filter((g) => g.required)];
          sites[id] = {
            files: groups.map((g) => [asset(`baked/${g.file}`), g.bytes]),
            modules: (region ? [...joinedMembers(region), ...joinedRegions(region).map((r) => r.id)] : [id]).map((m) => files.find((f) => f.type === 'chunk' && f.facadeModuleId?.endsWith(`/baked/${folderOf(m)}/manifest.json`))?.fileName).filter(Boolean),
          };
          // Terrain v2's code, where a scene of the page has it (its first tiles it asks for itself).
          if ((region ? joinedMembers(region) : [id]).some((m) => manifestOf(m)?.moments[0].terrain2)) {
            for (const path of ['/src/terrain2/index.js', '/src/terrain2/vegetation/index.js']) {
              const chunk = files.find((f) => f.type === 'chunk' && f.facadeModuleId?.endsWith(path))?.fileName;
              if (chunk) sites[id].modules.push(chunk);
            }
          }
          if (sites[id].files.some(([url]) => !url)) throw new Error(`early files: a file of ${id} is not in the build`);
        }
        if (!code || !Object.keys(sites).length) return html;
        return { html, tags: [{ tag: 'script', injectTo: 'head', children: `(${start})(${JSON.stringify(sites)}, ${JSON.stringify(code)})` }] };
      },
    },
  };
}
