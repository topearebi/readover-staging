import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

// Set up JSDOM environment before importing app modules
const dom = new JSDOM('<!DOCTYPE html><html><body><div id="toast"></div><nav class="tabbar"></nav></body></html>', {
  url: 'http://localhost:3000/',
});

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
globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
globalThis.matchMedia = () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} });
globalThis.scrollTo = () => {};

// In-memory IndexedDB mock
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

const { openNote } = await import('./src/ui/reader.js');
const { closeAll } = await import('./src/ui/overlay.js');
const { parseNote } = await import('./src/markdown.js');
const { saveSource, items: itemStore, content: contentStore, keyOf } = await import('./src/store.js');

const wait = (ms = 40) => new Promise((r) => setTimeout(r, ms));

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL: ${name}\n  ${err.message}`);
    failed++;
  }
}

async function seedNotes() {
  idbData.clear();
  window.dispatchEvent(new CustomEvent('readover:notes-changed'));
  const src = { id: 'device', type: 'device', name: 'This device' };
  await saveSource(src);

  const targetText = '# Target Note\n\nSome reference content.';
  const targetParsed = parseNote(targetText, 'target-note.md');
  const targetItem = {
    key: keyOf('device', 'target-note.md'),
    sourceId: 'device',
    kind: 'note',
    path: 'target-note.md',
    folder: '',
    name: 'target-note.md',
    sha: 'sha-target-1',
    title: targetParsed.title,
    links: targetParsed.links,
    excerpt: targetParsed.excerpt,
    updatedAt: Date.now(),
  };
  await itemStore.put(targetItem);
  await contentStore.put({ key: targetItem.key, sha: targetItem.sha, text: targetText });

  const mainText = '# Main Note\n\nInitial body text.';
  const mainParsed = parseNote(mainText, 'main-note.md');
  const mainItem = {
    key: keyOf('device', 'main-note.md'),
    sourceId: 'device',
    kind: 'note',
    path: 'main-note.md',
    folder: '',
    name: 'main-note.md',
    sha: 'sha-main-1',
    title: mainParsed.title,
    links: mainParsed.links,
    excerpt: mainParsed.excerpt,
    updatedAt: Date.now(),
  };
  await itemStore.put(mainItem);
  await contentStore.put({ key: mainItem.key, sha: mainItem.sha, text: mainText });

  return { src, mainItem, targetItem };
}

function clearReaderDom() {
  closeAll();
  document.querySelectorAll('.reader').forEach((n) => n.remove());
  document.body.classList.remove('has-reader', 'has-book-reader');
}

// Track unhandled promise rejections (how the uncaught TypeError surfaces in Node)
const unhandledErrors = [];
const onUnhandled = (err) => unhandledErrors.push(err);
process.on('unhandledRejection', onUnhandled);

// AC1 & AC2: Saving an edit from the reader raises no uncaught error
await runTest('RO-36 AC1/AC2: Saving an edit from the reader raises no uncaught error', async () => {
  clearReaderDom();
  unhandledErrors.length = 0;
  const { mainItem } = await seedNotes();

  let capturedOnSaved = null;
  await openNote(mainItem, {
    editNote: (_item, { onSaved }) => {
      capturedOnSaved = onSaved;
    },
  });

  const readerDock = document.querySelector('.reader-dock');
  assert.ok(readerDock, 'Reader dock should be present');
  assert.equal(readerDock.hidden, false, 'Reader dock should be visible for writable note');
  const editBtn = document.querySelector('.reader-dock-btn-primary');
  assert.ok(editBtn, 'Edit button should be present in reader dock');
  editBtn.click();
  await wait(20);
  assert.equal(typeof capturedOnSaved, 'function', 'editNote should receive onSaved callback');

  const updatedText = '# Main Note\n\nUpdated body text.';
  const parsed = parseNote(updatedText, mainItem.path);
  const savedItem = { ...mainItem, sha: 'sha-main-2', title: parsed.title, links: parsed.links, excerpt: parsed.excerpt };
  await itemStore.put(savedItem);
  await contentStore.put({ key: savedItem.key, sha: savedItem.sha, text: updatedText });

  await capturedOnSaved(savedItem, updatedText);
  await wait(50);

  assert.equal(readerDock.hidden, false, 'Reader dock should be restored after save');
  assert.equal(
    unhandledErrors.length,
    0,
    `Expected no uncaught error on save, got: ${unhandledErrors.map((e) => e?.message || e).join('; ')}`
  );
});

// AC3: Adding a [[link]] updates the connections panel without reopening the note
await runTest('RO-36 AC3: Adding a [[link]] shows it in the connections panel without reopening', async () => {
  clearReaderDom();
  unhandledErrors.length = 0;
  const { mainItem } = await seedNotes();

  let capturedOnSaved = null;
  await openNote(mainItem, {
    editNote: (_item, { onSaved }) => {
      capturedOnSaved = onSaved;
    },
  });
  await wait(40);

  const initialReader = document.querySelector('.reader');
  const initialBacklinks = document.querySelector('.reader .backlinks');
  assert.ok(initialBacklinks, 'Connections section should exist');
  assert.equal(initialBacklinks.hidden, true, 'Connections panel should initially be hidden');

  document.querySelector('.reader-dock-btn-primary').click();
  await wait(20);

  const updatedText = '# Main Note\n\nSee [[Target Note]] for details.';
  const parsed = parseNote(updatedText, mainItem.path);
  const savedItem = { ...mainItem, sha: 'sha-main-3', title: parsed.title, links: parsed.links, excerpt: parsed.excerpt };
  await itemStore.put(savedItem);
  await contentStore.put({ key: savedItem.key, sha: savedItem.sha, text: updatedText });

  await capturedOnSaved(savedItem, updatedText);
  await wait(50);

  assert.equal(unhandledErrors.length, 0, 'No uncaught error should occur when adding a link');
  assert.equal(document.querySelectorAll('.reader').length, 1, 'Reader should remain open without reopening');
  assert.equal(document.querySelector('.reader'), initialReader, 'Same reader element should stay mounted');
  const updatedBacklinks = document.querySelector('.reader .backlinks');
  assert.equal(updatedBacklinks.hidden, false, 'Connections panel should be visible after adding [[Target Note]]');
  assert.ok(
    updatedBacklinks.textContent.includes('Target Note'),
    `Connections panel should show "Target Note", got: ${updatedBacklinks.textContent}`
  );
});

// AC4: Removing a [[link]] drops it from the connections panel without reopening the note
await runTest('RO-36 AC4: Removing a [[link]] drops it from the connections panel without reopening', async () => {
  clearReaderDom();
  unhandledErrors.length = 0;
  const { mainItem } = await seedNotes();

  // Start with a note that already links to Target Note
  const linkedText = '# Main Note\n\nSee [[Target Note]] for details.';
  const linkedParsed = parseNote(linkedText, mainItem.path);
  const linkedItem = { ...mainItem, sha: 'sha-main-4', title: linkedParsed.title, links: linkedParsed.links, excerpt: linkedParsed.excerpt };
  await itemStore.put(linkedItem);
  await contentStore.put({ key: linkedItem.key, sha: linkedItem.sha, text: linkedText });

  let capturedOnSaved = null;
  await openNote(linkedItem, {
    editNote: (_item, { onSaved }) => {
      capturedOnSaved = onSaved;
    },
  });
  await wait(50);

  const initialReader = document.querySelector('.reader');
  const initialBacklinks = document.querySelector('.reader .backlinks');
  assert.equal(initialBacklinks.hidden, false, 'Connections panel should initially show Target Note');
  assert.ok(initialBacklinks.textContent.includes('Target Note'), 'Connections panel should initially include Target Note');

  document.querySelector('.reader-dock-btn-primary').click();
  await wait(20);

  const unlinkedText = '# Main Note\n\nLink removed.';
  const unlinkedParsed = parseNote(unlinkedText, mainItem.path);
  const savedItem = { ...linkedItem, sha: 'sha-main-5', title: unlinkedParsed.title, links: unlinkedParsed.links, excerpt: unlinkedParsed.excerpt };
  await itemStore.put(savedItem);
  await contentStore.put({ key: savedItem.key, sha: savedItem.sha, text: unlinkedText });

  await capturedOnSaved(savedItem, unlinkedText);
  await wait(50);

  assert.equal(unhandledErrors.length, 0, 'No uncaught error should occur when removing a link');
  assert.equal(document.querySelectorAll('.reader').length, 1, 'Reader should remain open without reopening');
  assert.equal(document.querySelector('.reader'), initialReader, 'Same reader element should stay mounted');
  const updatedBacklinks = document.querySelector('.reader .backlinks');
  assert.equal(updatedBacklinks.hidden, true, 'Connections panel should be hidden after removing [[Target Note]]');
  assert.ok(
    !updatedBacklinks.textContent.includes('Target Note'),
    `Connections panel should not show "Target Note", got: ${updatedBacklinks.textContent}`
  );
});

process.off('unhandledRejection', onUnhandled);
console.log(`\nRO-36 reader edit save tests: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
