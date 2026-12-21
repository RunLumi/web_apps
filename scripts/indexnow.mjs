// Tells IndexNow engines (Bing, Yandex, Seznam, Naver and others) which web app pages a deploy changed,
// and only those. Each build writes dist/webapps/indexnow-manifest.json: a short hash of every page's HTML,
// keyed by canonical URL. The deploy job runs `prepare` after the build and before deploying: it reads the
// manifest the live site serves now and diffs it against the new build. After the deploy `submit` waits
// until the live site serves the new manifest, then sends only the changed and removed URLs.
// If the live manifest is missing or unreadable, every page is submitted. If submitting fails, nothing is
// lost: the live manifest still holds the old hashes, so the next deploy's diff includes these pages again.
// The key is public by design: engines verify it by fetching keyLocation from this site.
//
//   node scripts/indexnow.mjs prepare   after `npm run build`, before `wrangler deploy`
//   node scripts/indexnow.mjs submit    after the deploy
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const ORIGIN = 'https://runlumi.app';
const BASE = '/webapps';
const MANIFEST = 'indexnow-manifest.json';
const LIVE_MANIFEST = `${ORIGIN}${BASE}/${MANIFEST}`;
const BATCH = 10_000; // IndexNow's limit per request
const KEY_RETRIES = 5; // 403 retries per batch: 5 x 60 s covers the first verification of a new key file
const KEY_RETRY_DELAY = 60_000;
const PENDING = join(process.env.RUNNER_TEMP ?? tmpdir(), 'indexnow-pending.json');

const root = new URL('../dist/webapps/', import.meta.url); // what wrangler deploys under /webapps
const publicDir = new URL('../public/', import.meta.url);

const keyFile = readdirSync(publicDir).find((f) => /^[a-f0-9]{32}\.txt$/.test(f));
if (!keyFile) throw new Error('indexnow: no <32-hex>.txt key file in public/');
const key = keyFile.slice(0, -4);
if (readFileSync(new URL(keyFile, publicDir), 'utf8').trim() !== key) {
  throw new Error('indexnow: the key file must contain its own name');
}

function sitemapUrls() {
  const dir = new URL('sitemaps/', root);
  const urls = new Set();
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.xml')) continue;
    for (const m of readFileSync(new URL(file, dir), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)) urls.add(m[1]);
  }
  if (urls.size === 0) throw new Error('indexnow: the locale sitemaps list no URLs');
  for (const url of urls) {
    if (url !== ORIGIN + BASE && !url.startsWith(`${ORIGIN}${BASE}/`)) throw new Error(`indexnow: ${url} is outside ${ORIGIN}${BASE}`);
  }
  return [...urls].sort();
}

// Pages are written as <path>/index.html (see scripts/pack.mjs), so a canonical URL maps to one file.
function pageHash(url) {
  const rel = new URL(url).pathname.slice(BASE.length); // '' for the base URL, else '/locale/...'
  const file = new URL(`${rel.slice(1)}${rel ? '/' : ''}index.html`, root);
  return createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16);
}

async function fetchLiveManifest() {
  try {
    const res = await fetch(LIVE_MANIFEST, { cache: 'no-store' });
    if (res.status === 404) return null; // first deploy with a manifest
    if (!res.ok) throw new Error(`status ${res.status}`);
    return await res.json();
  } catch (error) {
    console.log(`::warning::indexnow: could not read the live manifest (${error.message}); submitting every page`);
    return null;
  }
}

async function prepare() {
  const urls = sitemapUrls();
  const manifest = {};
  for (const url of urls) manifest[url] = pageHash(url);
  writeFileSync(new URL(MANIFEST, root), JSON.stringify(manifest));

  const live = await fetchLiveManifest();
  const changed = urls.filter((url) => !live || live[url] !== manifest[url]);
  const removed = live ? Object.keys(live).filter((url) => !(url in manifest)) : [];
  writeFileSync(PENDING, JSON.stringify([...changed, ...removed]));
  console.log(`indexnow: ${changed.length} changed and ${removed.length} removed of ${urls.length} pages`);
}

async function submit() {
  const pending = JSON.parse(readFileSync(PENDING, 'utf8'));
  if (pending.length === 0) {
    console.log('indexnow: no page changed; nothing to submit');
    return;
  }

  // Wait until the live site serves this build, so engines do not crawl the old pages.
  const expected = readFileSync(new URL(MANIFEST, root), 'utf8');
  let live = false;
  for (let attempt = 0; attempt < 30 && !live; attempt++) {
    const res = await fetch(LIVE_MANIFEST, { cache: 'no-store' }).catch(() => null);
    live = Boolean(res?.ok) && (await res.text()) === expected;
    if (!live) await sleep(10_000);
  }
  if (!live) {
    console.log(`::warning::indexnow: the live site does not serve this build yet; ${pending.length} URLs not submitted. The next deploy resends them.`);
    return;
  }

  for (let i = 0; i < pending.length; i += BATCH) {
    const urlList = pending.slice(i, i + BATCH);
    const post = () =>
      fetch('https://api.indexnow.org/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ host: 'runlumi.app', key, keyLocation: `${ORIGIN}${BASE}/${keyFile}`, urlList }),
      });
    // 403 means IndexNow has not verified the key file yet, which happens right after the key is first deployed.
    // Wait and retry the same batch before giving up.
    let res = await post();
    for (let attempt = 1; res.status === 403 && attempt <= KEY_RETRIES; attempt++) {
      console.log(`indexnow: 403, key not verified yet; retry ${attempt} of ${KEY_RETRIES} in ${KEY_RETRY_DELAY / 1000} s`);
      await sleep(KEY_RETRY_DELAY);
      res = await post();
    }
    // 200 and 202 mean accepted; anything else is reported but must not fail a deploy that already succeeded.
    console.log(`indexnow: ${res.status} for ${urlList.length} URLs`);
    if (![200, 202].includes(res.status)) console.log(`::warning::IndexNow returned ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
}

const command = process.argv[2];
if (command === 'prepare') await prepare();
else if (command === 'submit') await submit();
else throw new Error('usage: node scripts/indexnow.mjs prepare|submit');
