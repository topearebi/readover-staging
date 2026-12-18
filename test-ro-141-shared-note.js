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

const toastMessages = [];
const mockToastEl = {
  replaceChildren: (...nodes) => {
    const text = nodes.map((n) => n?.textContent || '').join('');
    if (text) toastMessages.push(text);
  },
  append: () => {},
  classList: { add: () => {}, remove: () => {} },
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
  id: 'gh-notes',
  type: 'github',
  name: 'GitHub Notes',
  owner: 'testuser',
  repo: 'notes',
  branch: 'main',
  token: 'stub',
};

const davSource = {
  id: 'dav-notes',
  type: 'webdav',
  name: 'WebDAV Notes',
  url: 'https://dav.example.com/notes',
  username: 'reader',
  password: 'stub-password',
};

function resetWithSource(src) {
  storageMap.clear();
  idbData.clear();
  toastMessages.length = 0;
  store.saveSource(src);
  store.setPrefs({ notesHome: src.id, notesFolder: '', highlightsFolder: 'Highlights' });
}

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

// AC1/AC2: app.js does not call writeNote with wrong arguments; Save Note writes to the chosen library
await runTest('RO-141 AC1/AC2: Save Note writes to the chosen library (WebDAV PUT)', async () => {
  const appSrc = fs.readFileSync(new URL('./src/app.js', import.meta.url), 'utf8');
  assert.ok(!appSrc.includes('library.writeNote(finalItem, text)'), 'app.js must not call library.writeNote with (finalItem, text)');
  assert.equal(typeof insights.commitIncomingNote, 'function', 'insights.commitIncomingNote must be exported');

  resetWithSource(davSource);
  let putUrl = null;
  let putBody = null;
  globalThis.fetch = async (url, init) => {
    if (init?.method === 'PUT') {
      putUrl = url;
      putBody = init.body;
      return { ok: true, status: 201, headers: new Headers({ ETag: '"dav-etag-1"' }) };
    }
    return { ok: true, status: 200, headers: new Headers() };
  };

  const res = await insights.commitIncomingNote({ name: 'shared-idea.md' }, '# Shared Idea\nBody text');
  assert.ok(putUrl && putUrl.includes('Highlights/shared-idea.md'), `expected PUT to Highlights/shared-idea.md, got ${putUrl}`);
  assert.equal(putBody, '# Shared Idea\nBody text');
  assert.equal(res.synced, true);
});

// AC3 & AC5: Given no connection on GitHub, note is kept in outbox and remains after refresh
await runTest('RO-141 AC3/AC5: Offline GitHub Save Note is queued and remains after refresh', async () => {
  assert.equal(typeof insights.commitIncomingNote, 'function', 'insights.commitIncomingNote must be exported');
  resetWithSource(ghSource);
  globalThis.fetch = async () => {
    throw new TypeError('Failed to fetch');
  };

  const res = await insights.commitIncomingNote({ name: 'offline-clip.md' }, 'Clipped while offline');
  const pending = await store.outbox.all();
  assert.ok(pending.some((p) => p.path === 'Highlights/offline-clip.md'), 'note must be queued in outbox for sending later');

  // Refresh GitHub library without the unsent note
  await library.applyFileList(ghSource, [{ path: 'other.md', sha: 'other-sha', size: 10 }]);
  const kept = await store.items.get(res.item.key);
  assert.ok(kept, 'unsent note must remain on device after refresh');
});

// AC4 & AC5: Given remote write fails (e.g. WebDAV 500), user is told it is only on this device, and it remains on refresh
await runTest('RO-141 AC4/AC5: Failed write tells user note is only on this device and keeps it on refresh', async () => {
  assert.equal(typeof insights.commitIncomingNote, 'function', 'insights.commitIncomingNote must be exported');
  resetWithSource(davSource);
  globalThis.fetch = async () => ({ ok: false, status: 500, headers: new Headers() });

  const res = await insights.commitIncomingNote({ name: 'failed-clip.md' }, 'Body');
  assert.equal(res.synced, false);
  const combined = toastMessages.join(' ').toLowerCase();
  assert.ok(
    combined.includes('this device'),
    `toast must tell user the note is only on this device; got: "${toastMessages.join(' | ')}"`
  );

  // Refresh WebDAV library without the unsent note
  await library.applyFileList(davSource, [{ path: 'other.md', sha: 'other-sha', size: 10 }]);
  const kept = await store.items.get(res.item.key);
  assert.ok(kept, 'unsent note must remain on device after refresh');
});

// AC6: Given a note saved by v4.0.0 (no sha) and still on the device, refresh keeps it
await runTest('RO-141 AC6: Note saved by v4.0.0 (missing sha) is kept on refresh', async () => {
  resetWithSource(ghSource);
  const legacyKey = store.keyOf(ghSource.id, 'Highlights/v400-shared.md');
  await store.items.put({
    key: legacyKey,
    sourceId: ghSource.id,
    path: 'Highlights/v400-shared.md',
    folder: 'Highlights',
    name: 'v400-shared.md',
    kind: 'note',
    addedAt: 1700000000000,
  });
  await store.content.put({ key: legacyKey, sourceId: ghSource.id, text: 'Saved in v4.0.0' });

  await library.applyFileList(ghSource, [{ path: 'other.md', sha: 'other-sha', size: 10 }]);
  const kept = await store.items.get(legacyKey);
  assert.ok(kept, 'v4.0.0 shared note must NOT be removed on refresh');
  const keptContent = await store.content.get(legacyKey);
  assert.equal(keptContent?.text, 'Saved in v4.0.0');
});

console.log(`\nRO-141 shared/opened note tests: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
