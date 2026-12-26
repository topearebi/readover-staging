/**
 * The shared theme lives at an unversioned path (vendor/ui-themes/), so the
 * service worker must not keep it forever the way it keeps versioned libraries.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const listeners = {};
const stores = new Map();
let online = true;
let served = 'old';
const key = (req) => (typeof req === 'string' ? req : req.url);
const open = async (name) => {
  if (!stores.has(name)) stores.set(name, new Map());
  const store = stores.get(name);
  return { match: async (req) => store.get(key(req))?.clone(), put: async (req, res) => void store.set(key(req), res) };
};
const fetch = async () => {
  if (!online) throw new TypeError('offline');
  const res = new Response(served);
  Object.defineProperty(res, 'type', { value: 'basic' });
  const clone = res.clone.bind(res);
  res.clone = () => Object.defineProperty(clone(), 'type', { value: 'basic' });
  return res;
};
vm.runInNewContext(fs.readFileSync(new URL('./sw.js', import.meta.url), 'utf8'), {
  self: { addEventListener: (type, fn) => (listeners[type] = fn), location: { origin: 'https://app.test' } },
  caches: { open }, fetch, URL, Request, Response, Promise, setTimeout, clearTimeout, console,
});

const get = async (path) => {
  let reply;
  const waits = [];
  listeners.fetch({
    request: new Request(`https://app.test/${path}`),
    respondWith: (p) => (reply = p),
    waitUntil: (p) => waits.push(p),
  });
  const res = await reply;
  const text = await res.text();
  await Promise.all(waits);
  return text;
};

const theme = 'vendor/ui-themes/themes/manifest.json';
const library = 'vendor/marked-15.0.12/marked.esm.js';
await get(theme);
await get(library);
served = 'new';
assert.equal(await get(theme), 'new', 'a re-synced shared theme reaches an installed app');
assert.equal(await get(library), 'old', 'versioned libraries stay cached');
online = false;
assert.equal(await get(theme), 'new', 'the shared theme still loads offline');
console.log('✓ shared theme updates reach installed apps and still work offline');
process.exit(0);
