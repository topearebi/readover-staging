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

const mockToastEl = {
  replaceChildren: () => {},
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
const insights = await import('./src/insights.js');

const devSource = {
  id: 'device',
  type: 'device',
  name: 'This device',
};

function resetWithDevice() {
  storageMap.clear();
  idbData.clear();
  store.saveSource(devSource);
  store.setPrefs({ notesHome: 'device', notesFolder: '', highlightsFolder: 'Highlights' });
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

// AC2 & AC5: Given a note with the same name exists, the new one gets a different name and the existing note is unchanged
await runTest('RO-142 AC2/AC5: Saving an opened file with an existing name gives it a new name and keeps the original unchanged', async () => {
  resetWithDevice();
  const first = await insights.commitIncomingNote({ name: 'ideas.md' }, 'Original note content');
  const second = await insights.commitIncomingNote({ name: 'ideas.md' }, 'Second note content');

  assert.notEqual(second.item.path, first.item.path, `second note must get a different path, both got "${first.item.path}"`);
  const firstContent = await store.content.get(first.item.key);
  const secondContent = await store.content.get(second.item.key);
  assert.equal(firstContent?.text, 'Original note content', 'existing note must remain unchanged');
  assert.equal(secondContent?.text, 'Second note content', 'new note must have its own content');
});

// AC3: Given two untitled shares, both notes exist
await runTest('RO-142 AC3: Two untitled shares both exist without overwriting each other', async () => {
  resetWithDevice();
  const s1 = await insights.commitIncomingNote({ name: 'shared-note.md' }, 'First untitled share');
  const s2 = await insights.commitIncomingNote({ name: 'shared-note.md' }, 'Second untitled share');

  assert.notEqual(s1.item.key, s2.item.key, 'two untitled shares must have distinct keys');
  const all = await store.items.all();
  assert.equal(all.length, 2, `expected 2 notes in store, got ${all.length}`);
});

// AC4: Given a second share arrives before the first is saved, neither is lost (sw.js unique filename & app.js unique tempKey)
await runTest('RO-142 AC4: sw.js generates unique filenames for untitled shares and app.js uses unique session:note keys', async () => {
  const swSrc = fs.readFileSync(new URL('./sw.js', import.meta.url), 'utf8');
  assert.ok(
    !swSrc.includes('filename = `${baseName}.md`'),
    'sw.js must not reuse a static `${baseName}.md` filename that overwrites an unsaved share'
  );
  const appSrc = fs.readFileSync(new URL('./src/app.js', import.meta.url), 'utf8');
  assert.ok(
    !appSrc.includes('const tempKey = `session:note|${file.name}`'),
    'app.js must not reuse a static `session:note|${file.name}` key that overwrites an unsaved note'
  );
});

console.log(`\nRO-142 unique shared/opened note tests: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
