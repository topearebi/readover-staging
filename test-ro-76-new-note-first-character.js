import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

// RO-76 (#66): a new note exists from the first typed character. One test per
// acceptance criterion, written to fail before the change.
//
// "First sync" here means the note reaching its source for the first time (the
// device notebook, or a queued outbox write). Until then the note lives on this
// device as `local-unsent:<id>` and is removed if the user empties it.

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

// In-memory IndexedDB mock (same shape as test-ro-57/test-ro-36).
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
const notefile = await import('./src/notefile.js');
const { initCompose } = await import('./src/ui/compose.js');

const compose = initCompose({ showFirst() {} });
const titleInput = document.getElementById('writer-title');
const bodyInput = document.getElementById('writer-body');

const DEVICE = library.DEVICE_ID;
const wait = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const setVisibility = (value) =>
  Object.defineProperty(document, 'visibilityState', { value, configurable: true });
const fireInput = () => bodyInput.dispatchEvent(new dom.window.Event('input'));
const fireTitle = () => titleInput.dispatchEvent(new dom.window.Event('input'));

function reset() {
  idbData.clear();
  localStorage.clear();
  store.saveSource({ id: DEVICE, type: 'device', name: 'This device' });
}

const deviceNotes = async () => (await store.items.all()).filter((i) => i.sourceId === DEVICE);

/** Poll until `fn` returns a truthy value, or `timeout` ms pass. */
async function waitFor(fn, timeout = 1200, step = 25) {
  const start = Date.now();
  for (;;) {
    const value = await fn();
    if (value || Date.now() - start >= timeout) return value;
    await wait(step);
  }
}
/** The first note on this device, once the autosave has written it and settled. */
const firstDeviceNote = () =>
  waitFor(async () => {
    const note = (await deviceNotes())[0];
    if (!note) return null;
    if (!(await store.content.get(note.key))) return null;
    await wait(0); // let the autosave finish assigning its in-memory state
    return note;
  });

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

// AC1: no typed text, note closed -> nothing is created.
await run('RO-76 AC1: a new note closed with no typed text creates nothing', async () => {
  reset();
  await compose.open();

  setVisibility('hidden');
  document.dispatchEvent(new dom.window.Event('visibilitychange'));
  await wait(1200);

  assert.equal((await deviceNotes()).length, 0, 'no note was created');
  assert.equal(localStorage.getItem('readover.draft'), null, 'no legacy draft was written either');
});

// AC2: spaces and blank lines only -> nothing is created.
await run('RO-76 AC2: only spaces or blank lines typed creates nothing', async () => {
  reset();
  await compose.open();
  titleInput.value = '   ';
  bodyInput.value = '\n\n   \t\n  \n';
  fireInput();
  await wait(800);

  assert.equal((await deviceNotes()).length, 0, 'whitespace never creates a note');
});

// AC3: the first other character creates a note in the default folder, quickly.
await run('RO-76 AC3: the first non-space character creates a note in the default folder within 1 second', async () => {
  reset();
  await compose.open();
  bodyInput.value = 'a';
  fireInput();

  const notes = await waitFor(async () => {
    const n = await deviceNotes();
    return n.length ? n : null;
  }, 1000);
  assert.ok(notes, 'a note is created within 1 second');
  assert.equal(notes.length, 1, 'exactly one note exists');
  assert.equal(notes[0].folder, '', 'it is in the default (new-notes) folder');
  assert.match(notes[0].sha, /^local-unsent:/, 'it is kept on this device before it is sent');
});

// AC4: opening the writer for a new note is blank (the previous note is real).
await run('RO-76 AC4: the writer opens blank for the next new note', async () => {
  reset();
  await compose.open();
  bodyInput.value = 'Started but not finished.';
  fireInput();
  assert.ok(await firstDeviceNote(), 'the first note is created');

  await compose.open();
  assert.equal(titleInput.value, '', 'the title is blank');
  assert.equal(bodyInput.value, '', 'the body is blank');
});

// AC5: the file is named date-title at its first write, first line when no title.
await run('RO-76 AC5: the note is named date-title, using the first line when there is no title', async () => {
  const day = notefile.isoDay();
  reset();
  await compose.open();
  titleInput.value = 'My Big Idea';
  bodyInput.value = 'Body text.';
  fireInput();
  const withTitle = await firstDeviceNote();
  assert.ok(withTitle, 'one note created');
  assert.equal(withTitle.path, `${day}-my-big-idea.md`, 'named date and title');

  reset();
  await compose.open();
  bodyInput.value = 'Hello from the first line\nand a second line';
  fireInput();
  const fromFirstLine = await firstDeviceNote();
  assert.ok(fromFirstLine, 'one note created');
  assert.equal(fromFirstLine.path, `${day}-hello-from-the-first-line.md`, 'named date and the first line');
});

// AC6: a later title change does not rename the file.
await run('RO-76 AC6: a later title change does not rename the file', async () => {
  reset();
  await compose.open();
  titleInput.value = 'Original Title';
  bodyInput.value = 'Body.';
  fireInput();
  const before = await firstDeviceNote();
  assert.ok(before, 'the note was created');

  titleInput.value = 'A Completely Different Title';
  fireTitle();
  await wait(1200);

  const after = await store.items.get(before.key);
  assert.ok(after, 'the note still exists');
  assert.equal(after.path, before.path, 'the file was not renamed');
});

// AC7: emptied before the first sync -> removed.
await run('RO-76 AC7: a new note emptied before its first sync is removed', async () => {
  reset();
  await compose.open();
  bodyInput.value = 'x';
  fireInput();
  const created = await firstDeviceNote();
  assert.ok(created, 'the note was created');

  titleInput.value = '';
  bodyInput.value = '';
  fireInput();
  await wait(1200);

  assert.ok(!(await store.items.get(created.key)), 'the never-synced empty note is removed');
  assert.ok(!(await store.content.get(created.key)), 'its text is removed too');
});

// AC7 follow-up: "before the first sync" holds even after the note is reopened.
await run('RO-76 AC7 follow-up: a never-synced note emptied after reopening is still removed', async () => {
  reset();
  await compose.open();
  bodyInput.value = 'draft I will reopen and empty';
  fireInput();
  const created = await firstDeviceNote();
  assert.ok(created, 'the note was created');
  assert.match(created.sha, /^local-unsent:/, 'it has not been synced');

  await compose.open({ existingItem: await store.items.get(created.key) });
  titleInput.value = '';
  bodyInput.value = '';
  fireInput();
  await wait(1200);

  assert.ok(!(await store.items.get(created.key)), 'a never-synced note is removed when emptied');
});

// AC8: emptied after the first sync -> kept.
await run('RO-76 AC8: a new note emptied after its first sync is kept', async () => {
  reset();
  await compose.open();
  bodyInput.value = 'kept text';
  fireInput();
  const created = await firstDeviceNote();
  assert.ok(created, 'the note was created');

  // First sync: the note reaches its source (the device notebook here).
  const before = (await store.content.get(created.key)).text;
  await library.writeNote(library.deviceSource(true), created.path, before);

  titleInput.value = '';
  bodyInput.value = '';
  fireInput();
  await wait(1200);

  const after = await store.items.get(created.key);
  assert.ok(after, 'the synced note is kept when emptied');
  const cached = await store.content.get(created.key);
  assert.ok(cached, 'its text record is kept');
  assert.ok(!cached.text.includes('kept text'), 'the empty text replaced the old text');
});

// Follow-up: a title alone is typed text, so it creates a note named for it;
// clearing it before any sync removes the note.
await run('RO-76 follow-up: typing only a title creates the note, and clearing it removes it', async () => {
  const day = notefile.isoDay();
  reset();
  await compose.open();
  titleInput.value = 'Title Only Note';
  fireTitle();
  const created = await firstDeviceNote();
  assert.ok(created, 'a note is created from the title alone');
  assert.equal(created.path, `${day}-title-only-note.md`, 'named from the title');

  titleInput.value = '   ';
  fireTitle();
  await wait(1200);
  assert.ok(!(await store.items.get(created.key)), 'a never-synced title-only note is removed when cleared');
});

// Follow-up: typing on updates the same note; no duplicate is made.
await run('RO-76 follow-up: more typing updates the same note, no duplicate', async () => {
  reset();
  await compose.open();
  bodyInput.value = 'h';
  fireInput();
  const first = await firstDeviceNote();

  bodyInput.value = 'hello world';
  fireInput();
  await wait(1200);

  const notes = await deviceNotes();
  assert.equal(notes.length, 1, 'still one note');
  assert.equal(notes[0].key, first.key, 'the same note');
  assert.ok((await store.content.get(first.key)).text.includes('hello world'), 'the newer text is saved');
});

// Follow-up: a background refresh that lists nothing must leave the new note alone.
await run('RO-76 refresh: a library refresh does not delete an unsent new note', async () => {
  reset();
  await compose.open();
  bodyInput.value = 'still local';
  fireInput();
  const created = await firstDeviceNote();
  assert.ok(created, 'the note was created');

  await library.applyFileList({ id: DEVICE, type: 'device', name: 'This device' }, []);

  assert.ok(await store.items.get(created.key), 'the unsent new note survives the refresh');
});

console.log(`\nRO-76 new note from the first character tests: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
