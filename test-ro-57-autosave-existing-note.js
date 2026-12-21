import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

// RO-57: edits to an existing note autosave to this device. One test per
// acceptance criterion on issue #50, written to fail before the fix.

const html = `<!DOCTYPE html><html><body>
  <div id="toast"></div>
  <div id="writer-canvas" hidden>
    <button id="writer-back"></button>
    <button id="writer-crumbs"></button>
    <span id="writer-crumb-src"></span>
    <span id="writer-crumb-folder"></span>
    <span id="writer-status"></span>
    <button id="writer-done"></button>
    <div id="writer-scroll"></div>
    <input id="writer-title" />
    <textarea id="writer-body" class="writer-body" name="body"></textarea>
    <button id="writer-btn-cite"></button>
    <button id="writer-btn-graft"></button>
    <button id="compose-attach-image"></button>
    <input id="compose-image-input" type="file" />
    <button id="writer-btn-tag"></button>
    <button id="writer-btn-meta"></button>
    <span id="writer-meta-label"></span>
    <button id="compose-paste"></button>
    <button id="compose-include-citation"></button>
    <div id="research-drawer"></div>
    <button id="research-drawer-close"></button>
    <input id="research-drawer-search" />
    <div id="research-drawer-list"></div>
  </div>
</body></html>`;

const dom = new JSDOM(html, { url: 'http://localhost:3000/' });

globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.Node = dom.window.Node;
globalThis.Element = dom.window.Element;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.DocumentFragment = dom.window.DocumentFragment;
globalThis.CustomEvent = dom.window.CustomEvent;
globalThis.Event = dom.window.Event;
globalThis.MouseEvent = dom.window.MouseEvent;
globalThis.KeyboardEvent = dom.window.KeyboardEvent;
globalThis.localStorage = dom.window.localStorage;
globalThis.sessionStorage = dom.window.sessionStorage;
globalThis.history = dom.window.history;
globalThis.location = dom.window.location;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true, writable: true });
globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
globalThis.matchMedia = () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} });
globalThis.scrollTo = () => {};
globalThis.CSS = dom.window.CSS || { escape: (s) => s };

// In-memory IndexedDB mock (same shape as test-ro-36).
const idbData = new Map();
function makeReq(resultVal = null) {
  const r = { onsuccess: null, onerror: null, result: resultVal };
  queueMicrotask(() => {
    if (typeof r.onsuccess === 'function') r.onsuccess({ target: r });
  });
  return r;
}

const makeStore = (name) => ({
  get: (k) => makeReq(idbData.get(`${name}:${k}`) ?? undefined),
  put: (v) => {
    const key = v.key || v.id || v.sha;
    idbData.set(`${name}:${key}`, v);
    return makeReq(key);
  },
  delete: (k) => {
    idbData.delete(`${name}:${k}`);
    return makeReq(undefined);
  },
  getAll: () =>
    makeReq(
      Array.from(idbData.entries())
        .filter(([k]) => k.startsWith(`${name}:`))
        .map(([, v]) => v)
    ),
  clear: () => {
    for (const k of Array.from(idbData.keys())) {
      if (k.startsWith(`${name}:`)) idbData.delete(k);
    }
    return makeReq(undefined);
  },
  index: (idxName) => ({
    getAll: (val) =>
      makeReq(
        Array.from(idbData.entries())
          .filter(([k, v]) => k.startsWith(`${name}:`) && v?.[idxName] === val)
          .map(([, v]) => v)
      ),
    getAllKeys: (val) =>
      makeReq(
        Array.from(idbData.entries())
          .filter(([k, v]) => k.startsWith(`${name}:`) && v?.[idxName] === val)
          .map(([k]) => k.slice(name.length + 1))
      ),
  }),
});

const mockDb = {
  objectStoreNames: { contains: () => true },
  transaction: (storeNames) => {
    const names = Array.isArray(storeNames) ? storeNames : [storeNames];
    const tx = {
      oncomplete: null,
      onerror: null,
      error: null,
      objectStore: (n) => makeStore(n || names[0]),
    };
    setTimeout(() => {
      if (typeof tx.oncomplete === 'function') tx.oncomplete();
    }, 0);
    return tx;
  },
};

globalThis.indexedDB = {
  open: () => {
    const req = { onupgradeneeded: null, onsuccess: null, onerror: null, result: mockDb };
    queueMicrotask(() => {
      if (typeof req.onsuccess === 'function') req.onsuccess({ target: req });
    });
    return req;
  },
};

const store = await import('./src/store.js');
const library = await import('./src/library.js');
const { initCompose } = await import('./src/ui/compose.js');

const compose = initCompose({ showFirst() {} });
const titleInput = document.getElementById('writer-title');
const bodyInput = document.getElementById('writer-body');

const wait = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const setVisibility = (value) =>
  Object.defineProperty(document, 'visibilityState', { value, configurable: true });
const fireInput = () => bodyInput.dispatchEvent(new dom.window.Event('input'));

const ORIGINAL = '---\ntitle: Existing Note\n---\n\nOriginal body text.';

async function seedExistingNote(sha = 'dev:1') {
  idbData.clear();
  localStorage.clear();
  store.saveSource({ id: 'device', type: 'device', name: 'This device' });
  const key = store.keyOf('device', 'Existing Note.md');
  await store.items.put({
    key,
    sourceId: 'device',
    path: 'Existing Note.md',
    folder: '',
    name: 'Existing Note.md',
    kind: 'note',
    sha,
    committedSha: null,
  });
  await store.content.put({ key, sourceId: 'device', sha, text: ORIGINAL });
  return key;
}

const openNote = (item) => compose.open({ existingItem: item });

let passed = 0;
let failed = 0;
async function run(name, fn) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL: ${name}\n  ${err.message}`);
    failed++;
  } finally {
    setVisibility('visible');
  }
}

// AC1 + AC4: the failing reproduction, and the edit surviving a reload.
await run('RO-57 AC1/AC4: an autosaved edit is gone before the fix and survives a reload after it', async () => {
  const key = await seedExistingNote();
  await openNote(await store.items.get(key));
  bodyInput.value = 'Text that must survive.';
  fireInput();
  await wait(1200);

  // "Reload": reopen from what is on this device, not from the open writer.
  const fresh = await store.items.get(key);
  await openNote(fresh);
  assert.equal(bodyInput.value, 'Text that must survive.', 'the reloaded note shows the last saved text');
});

// AC2: a ~1s typing pause saves the note on this device.
await run('RO-57 AC2: a 1s typing pause saves the edit on this device', async () => {
  const key = await seedExistingNote();
  await openNote(await store.items.get(key));
  bodyInput.value = 'Edited body text.';
  fireInput();

  await wait(500);
  assert.equal((await store.items.get(key)).sha, 'dev:1', 'nothing is written before the pause ends');

  await wait(800);
  const saved = await store.items.get(key);
  assert.match(saved.sha, /^local-unsent:/, 'the item carries the local-unsent marker');
  const cached = await store.content.get(key);
  assert.equal(cached.sha, saved.sha, 'item and content agree on the local version');
  assert.ok(cached.text.includes('Edited body text.'), 'the saved text is the edited text');
});

// AC3: hiding the app saves immediately, without waiting for the pause.
await run('RO-57 AC3: hiding the app saves the note immediately', async () => {
  const key = await seedExistingNote();
  await openNote(await store.items.get(key));
  bodyInput.value = 'Hidden save text.';
  fireInput();

  setVisibility('hidden');
  document.dispatchEvent(new dom.window.Event('visibilitychange'));
  await wait(50);

  const saved = await store.items.get(key);
  assert.match(saved.sha, /^local-unsent:/, 'the note was saved before the 1s pause elapsed');
  assert.ok((await store.content.get(key)).text.includes('Hidden save text.'));
});

// AC5: no change since opening writes nothing.
await run('RO-57 AC5: no change since opening writes nothing', async () => {
  const key = await seedExistingNote();
  await openNote(await store.items.get(key));

  setVisibility('hidden');
  document.dispatchEvent(new dom.window.Event('visibilitychange'));
  await wait(1200);

  assert.equal((await store.items.get(key)).sha, 'dev:1', 'the item is untouched');
  assert.equal((await store.content.get(key)).text, ORIGINAL, 'the content is untouched');
});

// AC6: deleting all the text saves an empty note; nothing is deleted.
await run('RO-57 AC6: an emptied note is saved, not deleted', async () => {
  const key = await seedExistingNote();
  await openNote(await store.items.get(key));
  titleInput.value = '';
  bodyInput.value = '';
  fireInput();
  await wait(1200);

  const saved = await store.items.get(key);
  assert.ok(saved, 'the note still exists on this device');
  assert.match(saved.sha, /^local-unsent:/, 'the empty note was saved');
  const cached = await store.content.get(key);
  assert.ok(cached, 'the content record still exists');
  assert.ok(!cached.text.includes('Original body text.'), 'the old text is replaced by the empty note');
});

// A second edit in the same session updates the saved text.
await run('RO-57 follow-up: a second edit in the same session updates the saved text', async () => {
  const key = await seedExistingNote();
  await openNote(await store.items.get(key));

  bodyInput.value = 'First edit.';
  fireInput();
  await wait(1200);
  assert.ok((await store.content.get(key)).text.includes('First edit.'), 'the first edit is saved');

  bodyInput.value = 'Second edit.';
  fireInput();
  await wait(1200);
  const saved = await store.content.get(key);
  assert.ok(saved.text.includes('Second edit.'), 'the newer text is saved');
  assert.ok(!saved.text.includes('First edit.'), 'the older text is replaced');
});

// A note already carrying an unqueued autosave reopens with no false base.
await run('RO-57 follow-up: reopening an unqueued autosave keeps no false openBaseSha', async () => {
  const key = await seedExistingNote('local-unsent:1');
  await openNote(await store.items.get(key));

  bodyInput.value = 'Continued after reload.';
  fireInput();
  await wait(1200);

  const saved = await store.items.get(key);
  assert.match(saved.sha, /^local-unsent:/, 'still a local-unsent note');
  assert.equal(saved.committedSha ?? null, null, 'a local-unsent note with no committedSha keeps no base');
});

// Refresh-wipe protection: a library refresh must not overwrite an unqueued autosave.
await run('RO-57 refresh: applyFileList leaves an unqueued autosave alone', async () => {
  idbData.clear();
  localStorage.clear();
  const gh = { id: 'gh-1', type: 'github', name: 'Vault', owner: 'u', repo: 'r' };
  store.saveSource(gh);
  const key = store.keyOf('gh-1', 'Notes/edited.md');
  await store.items.put({ key, sourceId: 'gh-1', path: 'Notes/edited.md', folder: 'Notes', name: 'edited.md', kind: 'note', sha: 'local-unsent:1' });
  await store.content.put({ key, sourceId: 'gh-1', sha: 'local-unsent:1', text: 'Local autosave text.' });

  await library.applyFileList(gh, [{ path: 'Notes/edited.md', sha: 'remote-sha-9' }]);

  const after = await store.items.get(key);
  assert.equal(after.sha, 'local-unsent:1', 'the local-unsent item is not overwritten by the remote sha');
  assert.equal((await store.content.get(key)).text, 'Local autosave text.', 'the local text is preserved');
});

console.log(`\nRO-57 autosave existing note tests: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
