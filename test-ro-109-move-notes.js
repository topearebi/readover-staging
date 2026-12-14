import assert from 'node:assert/strict';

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

globalThis.document = {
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

// Controllable fetch mock for GitHub adapter
let fetchHandler = async () => {
  throw new Error('Unexpected fetch');
};
globalThis.fetch = (...args) => fetchHandler(...args);

const store = await import('./src/store.js');
const outbox = await import('./src/outbox.js');
const library = await import('./src/library.js');

const { items, content, keyOf } = store;

async function resetAll() {
  idbData.clear();
  storageMap.clear();
  fetchHandler = async () => {
    throw new Error('Offline: network unavailable');
  };
}

function makeGhSource(id = 'gh_test') {
  const src = {
    id,
    type: 'github',
    owner: 'tester',
    repo: 'notes',
    branch: 'main',
    root: '',
    token: 'ghp_dummy_token',
    name: 'GitHub Notes',
  };
  store.saveSource(src);
  return src;
}

async function seedNote(src, path, sha, cachedText = null, cachedSha = sha) {
  const key = keyOf(src.id, path);
  const item = {
    key,
    sourceId: src.id,
    path,
    sha,
    kind: 'note',
    title: path.replace(/\.md$/, ''),
    addedAt: Date.now(),
  };
  await items.put(item);
  if (cachedText !== null) {
    await content.put({ key, sourceId: src.id, sha: cachedSha, text: cachedText });
  }
  return item;
}

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  await resetAll();
  try {
    await fn();
    console.log(`PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error('  ', err.message || err);
    failed++;
  }
}

// Criterion 1-4: Unreadable note -> no copy written, original kept, user told it was not moved
await runTest('Unreadable offline GitHub note: no copy written, original kept, reported as failed', async () => {
  const gh = makeGhSource();
  const note = await seedNote(gh, 'secret.md', 'sha-remote-1', null);

  // Offline: fetch rejects
  fetchHandler = async () => {
    throw new Error('Network offline');
  };

  const result = await library.moveNotesBetweenSources(gh.id, library.DEVICE_ID, {
    noteKeys: [note.key],
  });

  // Must return structured result reporting 0 moved and 1 failed
  assert.equal(typeof result, 'object', 'Expected structured { moved, failed } result');
  assert.equal(result.moved, 0, 'Expected 0 notes moved');
  assert.equal(result.failed.length, 1, 'Expected 1 failed note');
  assert.equal(result.failed[0].path, 'secret.md');

  // No copy written to destination ('device')
  const devItems = await items.byIndex('sourceId', library.DEVICE_ID);
  assert.equal(devItems.length, 0, 'No copy should be written to destination');

  // Original kept in source and NOT queued for deletion
  const ghItems = await items.byIndex('sourceId', gh.id);
  assert.equal(ghItems.length, 1, 'Original item must be kept in source');
  assert.equal(ghItems[0].key, note.key);
  const pending = outbox.list ? await outbox.list() : JSON.parse(localStorage.getItem('readover.outbox') || '[]');
  assert.equal(pending.length, 0, 'Original must NOT be queued for deletion in outbox');
});

// Criterion 5: Mixed batch - readable notes move, unreadable notes stay
await runTest('Mixed batch: readable notes move while unreadable notes are kept and reported', async () => {
  const gh = makeGhSource();
  const badNote = await seedNote(gh, 'unreadable.md', 'sha-bad', null);
  const goodNote = await seedNote(gh, 'readable.md', 'sha-good', 'Hello world', 'sha-good');

  fetchHandler = async () => {
    throw new Error('Network offline');
  };

  const result = await library.moveNotesBetweenSources(gh.id, library.DEVICE_ID, {
    noteKeys: [badNote.key, goodNote.key],
  });

  assert.equal(result.moved, 1, 'Expected 1 readable note moved');
  assert.equal(result.failed.length, 1, 'Expected 1 unreadable note failed');
  assert.equal(result.failed[0].path, 'unreadable.md');

  // Destination has only readable.md with its text
  const devItems = await items.byIndex('sourceId', library.DEVICE_ID);
  assert.equal(devItems.length, 1, 'Only the readable note should be in destination');
  assert.equal(devItems[0].path, 'readable.md');
  const devContent = await content.get(devItems[0].key);
  assert.equal(devContent?.text, 'Hello world');

  // Source still has unreadable.md and NOT readable.md
  const ghItems = await items.byIndex('sourceId', gh.id);
  assert.equal(ghItems.length, 1, 'Unreadable note must remain in source');
  assert.equal(ghItems[0].path, 'unreadable.md');
});

// Criterion 6: Cached copy older than source -> current source text is moved
await runTest('Stale cache: fetches and moves current source text instead of stale cached copy', async () => {
  const gh = makeGhSource();
  const note = await seedNote(gh, 'updated.md', 'sha-new', 'Old cached text', 'sha-old');

  const newText = 'Fresh remote text from GitHub';
  fetchHandler = async (url) => {
    if (String(url).includes('/git/blobs/sha-new') || String(url).includes('/contents/updated.md')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ content: Buffer.from(newText, 'utf8').toString('base64'), encoding: 'base64' }),
        text: async () => newText,
      };
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  const result = await library.moveNotesBetweenSources(gh.id, library.DEVICE_ID, {
    noteKeys: [note.key],
  });

  assert.equal(result.moved, 1);
  assert.equal(result.failed.length, 0);

  const devItems = await items.byIndex('sourceId', library.DEVICE_ID);
  assert.equal(devItems.length, 1);
  const devContent = await content.get(devItems[0].key);
  assert.equal(devContent?.text, newText, 'Moved note must have current source text, not stale cache');
});

// Criterion 6 edge case: Stale cache + offline -> do NOT move stale copy, keep original
await runTest('Stale cache while offline: does not move stale copy and keeps original', async () => {
  const gh = makeGhSource();
  const note = await seedNote(gh, 'stale-offline.md', 'sha-new', 'Old cached text', 'sha-old');

  fetchHandler = async () => {
    throw new Error('Network offline');
  };

  const result = await library.moveNotesBetweenSources(gh.id, library.DEVICE_ID, {
    noteKeys: [note.key],
  });

  assert.equal(result.moved, 0);
  assert.equal(result.failed.length, 1);
  assert.equal((await items.byIndex('sourceId', library.DEVICE_ID)).length, 0);
  assert.equal((await items.byIndex('sourceId', gh.id)).length, 1);
});

// Criterion 4: User-facing summary reports when notes were not moved
await runTest('User-facing summary reports unreadable notes as not moved', async () => {
  const allFailedMsg = library.formatMoveSummary({ moved: 0, failed: [{ path: 'a.md' }] });
  assert.match(allFailedMsg, /1 note could not be read and was not moved; the original was kept/i);

  const partialMsg = library.formatMoveSummary({ moved: 2, failed: [{ path: 'a.md' }, { path: 'b.md' }] });
  assert.match(partialMsg, /Moved 2 notes/i);
  assert.match(partialMsg, /2 notes could not be read and were not moved/i);

  const okMsg = library.formatMoveSummary({ moved: 1, failed: [] });
  assert.equal(okMsg, 'Moved 1 note');
});

// Review fix: Device source missing content does not move or delete original
await runTest('Device source with missing content: moveDeviceNotes skips and keeps original', async () => {
  const dev = { id: library.DEVICE_ID, type: 'device', root: '', name: 'This device' };
  store.saveSource(dev);
  const gh = makeGhSource('gh_dest');
  await seedNote(dev, 'orphan.md', 'dev:123', null);

  const result = await library.moveDeviceNotes(gh);
  assert.equal(result.moved, 0);
  assert.equal(result.failed.length, 1);
  assert.equal(result.failed[0].path, 'orphan.md');
  assert.equal((await items.byIndex('sourceId', library.DEVICE_ID)).length, 1);
  assert.equal((await items.byIndex('sourceId', gh.id)).length, 0);
});

console.log(`\nRO-109 move-notes tests: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
