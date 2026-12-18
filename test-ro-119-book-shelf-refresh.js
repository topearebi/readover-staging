import assert from 'node:assert/strict';
import fs from 'node:fs';

// Mock browser globals before importing app modules
const storageMap = new Map();
globalThis.localStorage = {
  getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
  setItem: (k, v) => storageMap.set(k, String(v)),
  removeItem: (k) => storageMap.delete(k),
  clear: () => storageMap.clear(),
};

globalThis.CustomEvent = class CustomEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.detail = init.detail;
  }
};

// Track toast messages rendered into DOM
const toastMessages = [];
const mockToastEl = {
  replaceChildren: (...nodes) => {
    const text = nodes.map((n) => n?.textContent || '').join('');
    if (text) toastMessages.push(text);
  },
  append: () => {},
  classList: {
    add: () => {},
    remove: () => {},
  },
};

globalThis.document = {
  getElementById: (id) => (id === 'toast' ? mockToastEl : null),
  createElement: (tag) => ({ tagName: tag.toUpperCase(), textContent: '', className: '' }),
  addEventListener: () => {},
  removeEventListener: () => {},
};
globalThis.window = {
  document: globalThis.document,
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => true,
  localStorage: globalThis.localStorage,
};

// In-memory IndexedDB mock supporting byIndex('sourceId', val)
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
          .filter(([k, v]) => k.startsWith(`${name}:`) && (val === undefined || v?.[idxName] === val))
          .map(([, v]) => v)
      ),
    getAllKeys: (val) =>
      makeReq(
        Array.from(idbData.entries())
          .filter(([k, v]) => k.startsWith(`${name}:`) && (val === undefined || v?.[idxName] === val))
          .map(([, v]) => v.key || v.id)
      ),
  }),
});

globalThis.indexedDB = {
  open: () => {
    const mockDb = {
      close: () => {},
      objectStoreNames: { contains: () => true },
      createObjectStore: (name) => makeStore(name),
      transaction: (storeNames) => {
        const primary = Array.isArray(storeNames) ? storeNames[0] : storeNames;
        const tx = {
          objectStore: (n) => makeStore(n || primary),
          oncomplete: null,
          onerror: null,
          onabort: null,
        };
        setTimeout(() => {
          if (typeof tx.oncomplete === 'function') tx.oncomplete({});
        }, 0);
        return tx;
      },
    };
    const req = { onupgradeneeded: null, onsuccess: null, onerror: null, result: mockDb };
    queueMicrotask(() => {
      if (typeof req.onsuccess === 'function') req.onsuccess({ target: req });
    });
    return req;
  },
};

const store = await import('./src/store.js');
const library = await import('./src/library.js');
const insights = await import('./src/insights.js');

const ghSource = {
  id: 'gh-only',
  type: 'github',
  name: 'My GitHub Notes',
  owner: 'testuser',
  repo: 'test-notes',
  branch: 'main',
  token: 'stub',
};

function resetWithOnlyGitHub() {
  storageMap.clear();
  idbData.clear();
  toastMessages.length = 0;
  store.saveSource(ghSource);
  store.setPrefs({ booksHome: '' });
}

const sampleBookBlob = new Blob([new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x08, 0x00])], {
  type: 'application/epub+zip',
});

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

// AC2 & AC3: Given the books library cannot receive books, book is kept on This device and user is told where it was saved.
await runTest('RO-119 AC2/AC3: Book added when only GitHub is connected is kept on This device and user is told', async () => {
  resetWithOnlyGitHub();
  const saved = await insights.saveBookToVault({
    blob: sampleBookBlob,
    filename: 'meditations.epub',
    title: 'Meditations',
  });

  assert.equal(saved.sourceId, library.DEVICE_ID, `expected book to be stored on '${library.DEVICE_ID}', got '${saved.sourceId}'`);
  const storedItem = await store.items.get(saved.key);
  assert.ok(storedItem, 'book item should exist in store.items');
  const storedBlob = await store.blobs.get(saved.key);
  assert.ok(storedBlob?.blob, 'book blob should exist in store.blobs');

  assert.ok(toastMessages.length > 0, 'should tell the user where the book was saved');
  const combinedToasts = toastMessages.join(' ').toLowerCase();
  assert.ok(
    combinedToasts.includes('this device'),
    `toast should tell user the book was saved on This device; got: "${toastMessages.join(' | ')}"`
  );
});

// AC4 & AC5: Given that book and highlights in it, when the GitHub library is refreshed, both remain.
await runTest('RO-119 AC4/AC5: Book and its highlights remain after GitHub library refresh', async () => {
  resetWithOnlyGitHub();
  const saved = await insights.saveBookToVault({
    blob: sampleBookBlob,
    filename: 'meditations.epub',
    title: 'Meditations',
  });

  // Add highlights/progress for the book
  await store.progress.put({
    key: saved.key,
    sourceId: saved.sourceId,
    highlights: [{ id: 'hl-1', text: 'The impediment to action advances action.' }],
  });

  // Refresh GitHub library with only markdown notes (no books)
  await library.applyFileList(ghSource, [
    { path: 'notes/welcome.md', sha: 'note-sha-1', size: 42 },
  ]);

  const afterItem = await store.items.get(saved.key);
  assert.ok(afterItem, 'book item must still exist after GitHub refresh');
  const afterBlob = await store.blobs.get(saved.key);
  assert.ok(afterBlob?.blob, 'book blob must still exist after GitHub refresh');
  const afterProg = await store.progress.get(saved.key);
  assert.equal(afterProg?.highlights?.length, 1, 'book highlights must remain after GitHub refresh');
});

// AC6: Given a book added by v4.0.0 (under GitHub sourceId with vault: sha) and not yet erased, refresh keeps it.
await runTest('RO-119 AC6: Book added by v4.0.0 under GitHub source is kept when GitHub refreshes', async () => {
  resetWithOnlyGitHub();
  const legacyKey = store.keyOf(ghSource.id, 'books/legacy-v400.epub');
  const legacyItem = {
    key: legacyKey,
    sourceId: ghSource.id,
    path: 'books/legacy-v400.epub',
    folder: 'books',
    name: 'legacy-v400.epub',
    kind: 'epub',
    sha: 'vault:1700000000000',
    size: sampleBookBlob.size,
    addedAt: 1700000000000,
  };
  await store.items.put(legacyItem);
  await store.blobs.put({ key: legacyKey, sourceId: ghSource.id, sha: legacyItem.sha, blob: sampleBookBlob });
  await store.progress.put({
    key: legacyKey,
    sourceId: ghSource.id,
    highlights: [{ id: 'hl-legacy', text: 'Saved in v4.0.0' }],
  });

  // Refresh GitHub library with only markdown notes
  await library.applyFileList(ghSource, [
    { path: 'notes/welcome.md', sha: 'note-sha-1', size: 42 },
  ]);

  const afterItem = await store.items.get(legacyKey);
  assert.ok(afterItem, 'v4.0.0 book must NOT be erased by GitHub refresh');
  const afterBlob = await store.blobs.get(legacyKey);
  assert.ok(afterBlob?.blob, 'v4.0.0 book blob must NOT be erased by GitHub refresh');
  const afterProg = await store.progress.get(legacyKey);
  assert.equal(afterProg?.highlights?.length, 1, 'v4.0.0 book highlights must NOT be erased by GitHub refresh');
});

// AC7: Given Settings, GitHub is not offered as the books library.
await runTest('RO-119 AC7: Settings does not offer GitHub as the books library', async () => {
  const settingsSrc = fs.readFileSync(new URL('./src/ui/settings.js', import.meta.url), 'utf8');
  // Verify the books-home-select filter excludes github
  const blockMatch = settingsSrc.match(/books-home-select[\s\S]{0,900}booksSel\.replaceChildren/);
  assert.ok(blockMatch, 'could not locate books-home-select builder in src/ui/settings.js');
  const block = blockMatch[0];
  assert.ok(
    block.includes("s.type !== 'github'") || block.includes('canStoreBooks'),
    'Settings books-home-select must exclude GitHub sources'
  );
});

console.log(`\nRO-119 book shelf refresh tests: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
