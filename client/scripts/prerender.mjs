import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const work = path.join(root, '.prerender');
const manifest = path.join(work, 'pages.json');

let job;
try {
  job = JSON.parse(await fs.readFile(manifest, 'utf8'));
} catch {
  console.warn('[prerender] no page list (VITE_SITE_URL not set?): pages keep an empty body, as before.');
  process.exit(0);
}

const { render } = await import(pathToFileURL(path.join(work, 'ssr', 'entry-prerender.js')).href);
const api = (job.apiUrl || '').replace(/\/+$/, '');
const cache = new Map();

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const failed = new Set();

async function fetchApi(p) {
  if (cache.has(p)) return cache.get(p);
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(`${api}/api${p}`, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'nastown-prerender' } });
      if (res.ok) {
        const data = await res.json();
        cache.set(p, data);
        return data;
      }
      if (res.status === 404) break;
    } catch {
      void 0;
    }
    await sleep(attempt * 1500);
  }
  cache.set(p, undefined);
  failed.add(p);
  return undefined;
}

const UNSAFE_JSON = new RegExp(`[<>&${String.fromCharCode(0x2028, 0x2029)}]`, 'g');

async function renderPage(url) {
  let state;
  let html;
  for (let round = 0; round < 5; round++) {
    const data = {};
    for (const [k, v] of cache) if (v !== undefined) data[k] = v;
    state = { data, missing: new Set(), used: new Set() };
    globalThis.__NASTOWN_PRELOAD__ = state;
    html = await render(url);
    const wanted = [...state.missing].filter((p) => !cache.has(p));
    if (!wanted.length || !api) break;
    await Promise.all(wanted.map(fetchApi));
  }
  const used = Object.fromEntries([...state.used].filter((p) => state.data[p] !== undefined).map((p) => [p, state.data[p]]));
  const json = JSON.stringify(used).replace(UNSAFE_JSON, (c) => String.fromCharCode(92) + 'u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  return `<div id="root" data-prerendered>${html}</div><script type="application/json" id="nastown-data">${json}</script>`;
}

const EMPTY = '<div id="root"></div>';
let done = 0;
for (const page of job.pages) {
  const file = path.join(job.outDir, page.path === '/' ? 'index.html' : path.join(page.path, 'index.html'));
  const html = await fs.readFile(file, 'utf8');
  if (!html.includes(EMPTY)) continue;
  try {
    const body = await renderPage(page.path);
    await fs.writeFile(file, html.replace(EMPTY, () => body));
    done++;
  } catch (err) {
    console.warn(`[prerender] ${page.path}: ${err.message} (left as before)`);
  }
}
try {
  const shell = await fs.readFile(path.join(job.outDir, 'app.html'), 'utf8');
  const body = await renderPage('/this-page-does-not-exist');
  const notFound = shell
    .replace(/<!-- seo:start -->[\s\S]*?<!-- seo:end -->/, '<title>Page not found | NASTOWN</title>\n    <meta name="robots" content="noindex" />')
    .replace(EMPTY, () => body);
  await fs.writeFile(path.join(job.outDir, '404.html'), notFound);
} catch (err) {
  console.warn(`[prerender] 404 page: ${err.message}`);
}
delete globalThis.__NASTOWN_PRELOAD__;
await fs.rm(work, { recursive: true, force: true });
console.log(`[prerender] ${done} of ${job.pages.length} pages have their content in the HTML`);
if (failed.size) console.warn(`[prerender] could not load from the API after 4 tries: ${[...failed].join(', ')}`);
