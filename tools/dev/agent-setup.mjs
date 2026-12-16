#!/usr/bin/env node
// Prepares an agent's git worktree in one call (see CLAUDE.md, "Working as an agent").
//
//   node tools/dev/agent-setup.mjs --base <sha> [--bake machu-picchu,machu-picchu-t2] [--port 4191] [--log <dir>]
//
// Run it from the worktree's root. It
//   1. checks HEAD against --base and resets to it if the tree is clean (worktrees
//      are created from main, not from the working branch);
//   2. links node_modules from the main checkout;
//   3. copies the main checkout's bakes: in full (light caches included) for the
//      targets named in --bake, which the agent will rebake; for every other target
//      only what the viewer loads (manifest and the GLBs and tiles of the moments it
//      lists), so the region still loads round the site;
//   4. reports for each copied bake whether it matches this tree's inputs or must be
//      rebaked before screenshots (a stale copy shows old geometry and labels);
//   5. with --port, starts vite there in the background and waits until it answers.
// It never runs git in, or writes to, the main checkout.
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const argv = process.argv.slice(2);
const opt = (name) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
const say = (s) => console.log(s);

const here = resolve(git('rev-parse', '--show-toplevel'));
const main = resolve(dirname(resolve(here, git('rev-parse', '--git-common-dir'))));
if (here === main) {
  console.error('agent-setup: run this inside an agent worktree, not the main checkout');
  process.exit(1);
}
process.chdir(here);

// 1. The base commit.
const base = opt('base');
const head = git('rev-parse', 'HEAD');
if (base) {
  const want = git('rev-parse', base);
  if (want !== head) {
    if (git('status', '--porcelain', '--untracked-files=no')) {
      console.error(`agent-setup: HEAD is ${head.slice(0, 7)}, not ${want.slice(0, 7)}, and the tree has changes; resolve by hand`);
      process.exit(1);
    }
    git('reset', '--hard', want);
    say(`base: reset ${head.slice(0, 7)} -> ${want.slice(0, 7)}`);
  } else say(`base: ${want.slice(0, 7)} (as asked)`);
} else say(`base: ${head.slice(0, 7)} (no --base given; check it is the commit your brief names)`);

// 2. node_modules.
if (!existsSync('node_modules')) {
  symlinkSync(join(main, 'node_modules'), 'node_modules');
  say('node_modules: linked from the main checkout');
} else say('node_modules: present');

// 3. Bakes.
const bake = new Set((opt('bake') ?? '').split(',').filter(Boolean));
const from = join(main, 'baked');
const targets = existsSync(from) ? readdirSync(from).filter((d) => statSync(join(from, d)).isDirectory()) : [];
for (const id of bake) if (!targets.includes(id)) say(`bake ${id}: none in the main checkout; bake it from scratch`);
mkdirSync('baked', { recursive: true });
for (const id of targets) {
  const src = join(from, id), dst = join('baked', id);
  rmSync(dst, { recursive: true, force: true });
  if (bake.has(id)) {
    cpSync(src, dst, { recursive: true });
    say(`bake ${id}: copied in full (light cache included)`);
    continue;
  }
  // View only: the manifest's moments, without light caches or build caches.
  const manifest = existsSync(join(src, 'manifest.json')) ? readFileSync(join(src, 'manifest.json'), 'utf8') : '';
  const moments = new Set((JSON.parse(manifest || '{}').moments ?? []).map((m) => m.id));
  cpSync(src, dst, {
    recursive: true,
    filter: (p) => {
      const rel = p.slice(src.length + 1);
      if (!rel) return true;
      const top = rel.split('/')[0];
      // Light caches (light.bin, light-cells.bin) stay behind; terrain v2's tiles (t2/*.bin) are what it draws.
      if (top === 'cache' || /(^|\/)light[^/]*\.bin$/.test(rel)) return false;
      if (statSync(p).isDirectory() && rel === top && /^\d{4}-/.test(top)) return moments.has(top);
      return true;
    },
  });
  say(`bake ${id}: copied for viewing (no light cache)`);
}

// 4. Freshness against this tree's inputs.
const { inputHash } = await import(join(here, 'tools/bake/cache.mjs'));
for (const id of readdirSync('baked')) {
  const m = join('baked', id, 'manifest.json');
  if (!existsSync(m)) continue;
  const v2 = id.endsWith('-t2');
  const site = v2 ? id.slice(0, -3) : id;
  let want;
  try { want = inputHash(site, v2); } catch { continue; }
  const got = JSON.parse(readFileSync(m, 'utf8')).hash;
  const how = bake.has(id) ? 'rebake before screenshots' : 'only context round your site; rebake it if it is in your shots';
  say(`fresh ${id}: ${got === want ? 'yes' : `NO (baked ${got}, inputs ${want}): ${how}`}`);
}

// 5. The dev server.
const port = opt('port');
if (port) {
  const logDir = opt('log') ?? here;
  mkdirSync(logDir, { recursive: true });
  // A server this script started before (a re-run, e.g. after editing
  // vite.config.js) is stopped first: its whole process group (npx, vite).
  const pidFile = join(logDir, `vite-${port}.pid`);
  if (existsSync(pidFile)) {
    try { process.kill(-Number(readFileSync(pidFile, 'utf8')), 'SIGTERM'); say('vite: stopped the server started before'); } catch { /* gone */ }
    for (let i = 0; i < 20 && await fetch(`http://localhost:${port}/`).then(() => true, () => false); i++) await new Promise((r) => setTimeout(r, 250));
  }
  const out = openSync(join(logDir, `vite-${port}.log`), 'a');
  const child = spawn('npx', ['vite', '--port', port, '--strictPort'], { cwd: here, detached: true, stdio: ['ignore', out, out] });
  child.unref();
  writeFileSync(pidFile, String(child.pid)); // the process group's id: kill -- -<pid> stops it
  let ok = false;
  for (let i = 0; i < 60 && !ok; i++) {
    await new Promise((r) => setTimeout(r, 500));
    ok = await fetch(`http://localhost:${port}/`).then((r) => r.ok, () => false);
  }
  say(ok ? `vite: http://localhost:${port}/ (pid ${child.pid}, log ${join(logDir, `vite-${port}.log`)})` : `vite: not answering on ${port}; see ${join(logDir, `vite-${port}.log`)}`);
}
say(`playwright: global; scripts outside the repo need NODE_PATH=${execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim()}`);
