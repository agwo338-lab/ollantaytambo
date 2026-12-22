// The scenes' files, fetched in a worker (fetchWorker.js). The built page
// starts it, and the first files, before this code has come in
// (tools/early.mjs): what it was told until then is in `window.__early`.
import FetchWorker from './fetchWorker.js?worker';

const early = globalThis.__early ?? null;
const files = new Map(); // url -> { got, bytes: Promise, resolve, onBytes }
let worker = early?.worker ?? null;

function hear({ data: { url, got, bytes } }) {
  const f = files.get(url);
  if (!f) return;
  if (got) { f.got = got; f.onBytes?.(got); return; }
  if (bytes) f.onBytes?.(bytes.byteLength);
  f.resolve(bytes);
}
function add(url) {
  const f = { got: 0, onBytes: null };
  f.bytes = new Promise((resolve) => { f.resolve = resolve; });
  files.set(url, f);
  return f;
}
if (early) {
  for (const { url } of early.files) add(url);
  for (const message of early.told) hear(message);
  worker.onmessage = hear;
}

/** The file's bytes (`size` of them), or null where it cannot be had; `onBytes(n)`: how many are in. Each may be taken once. */
export async function fetchFile(path, size, onBytes = null) {
  const url = new URL(path, document.baseURI).href;
  if (typeof Worker === 'undefined') return fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  if (!worker) { worker = new FetchWorker(); worker.onmessage = hear; }
  let f = files.get(url);
  if (!f) { f = add(url); worker.postMessage({ url, size }); }
  f.onBytes = onBytes;
  if (f.got) onBytes?.(f.got);
  const bytes = await f.bytes;
  files.delete(url);
  return bytes;
}
