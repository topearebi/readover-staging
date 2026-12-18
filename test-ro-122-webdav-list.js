import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

// Provide DOMParser for WebDAV multistatus XML parsing
const dom = new JSDOM('');
globalThis.DOMParser = dom.window.DOMParser;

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

const store = await import('./src/store.js');
const library = await import('./src/library.js');
const webdav = await import('./src/sources/webdav.js');

const davSource = {
  id: 'dav-test',
  type: 'webdav',
  name: 'Test WebDAV',
  url: 'https://dav.example.com/books',
  username: 'reader',
  password: 'stub-password',
};

function makeMultistatusXml(selfHref, entries) {
  const items = [
    `<d:response><d:href>${selfHref}</d:href><d:propstat><d:prop><d:resourcetype><d:collection/></d:resourcetype></d:prop></d:propstat></d:response>`,
    ...entries.map((e) =>
      e.dir
        ? `<d:response><d:href>${e.href}</d:href><d:propstat><d:prop><d:resourcetype><d:collection/></d:resourcetype></d:prop></d:propstat></d:response>`
        : `<d:response><d:href>${e.href}</d:href><d:propstat><d:prop><d:resourcetype/><d:getcontentlength>${e.size || 100}</d:getcontentlength><d:getetag>"${e.etag || 'e1'}"</d:getetag></d:prop></d:propstat></d:response>`
    ),
  ];
  return `<?xml version="1.0" encoding="utf-8"?><d:multistatus xmlns:d="DAV:">${items.join('')}</d:multistatus>`;
}

/** Build a virtual WebDAV directory tree: map of pathname -> entries */
function installMockWebdav(tree, { failOnPath = null } = {}) {
  globalThis.fetch = async (url) => {
    const pathname = decodeURIComponent(new URL(url).pathname).replace(/\/+$/, '');
    if (failOnPath && pathname === failOnPath) {
      return { ok: false, status: 500, text: async () => 'Server Error' };
    }
    const entries = tree.get(pathname);
    if (!entries) {
      return { ok: false, status: 404, text: async () => 'Not Found' };
    }
    return {
      ok: true,
      status: 207,
      text: async () => makeMultistatusXml(pathname + '/', entries),
    };
  };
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

// AC2 & AC3: 500 folders at one level + nested folders inside them
await runTest('RO-122 AC2/AC3: 500 folders at one level and nested subfolders all list every file', async () => {
  const tree = new Map();
  const rootEntries = [];
  for (let i = 1; i <= 500; i++) {
    const dir = `/books/author-${String(i).padStart(3, '0')}`;
    rootEntries.push({ href: `${dir}/`, dir: true });
    const dirEntries = [
      { href: `${dir}/book-${i}.epub`, dir: false, etag: `etag-${i}`, size: 1000 + i },
    ];
    // Add nested subfolders inside some folders (including past #200)
    if (i === 1 || i === 250 || i === 500) {
      const sub = `${dir}/series`;
      dirEntries.push({ href: `${sub}/`, dir: true });
      tree.set(sub, [
        { href: `${sub}/nested-${i}.epub`, dir: false, etag: `nested-${i}`, size: 2000 + i },
      ]);
    }
    tree.set(dir, dirEntries);
  }
  tree.set('/books', rootEntries);
  installMockWebdav(tree);

  const files = await webdav.listFiles(davSource);
  assert.equal(files.length, 503, `expected 503 files (500 top-level + 3 nested), got ${files.length}`);
  assert.ok(files.some((f) => f.path === 'author-500/book-500.epub'), 'must include book in folder 500');
  assert.ok(files.some((f) => f.path === 'author-500/series/nested-500.epub'), 'must include nested book in folder 500');
});

// AC4: Given listing stops before it finishes, nothing is removed from the device
await runTest('RO-122 AC4: Incomplete listing throws and removes nothing from device', async () => {
  storageMap.clear();
  idbData.clear();
  store.saveSource(davSource);

  // Seed 2 existing books on the device
  const existingFiles = [
    { path: 'author-001/book-1.epub', sha: 'etag-1', size: 1001 },
    { path: 'author-002/book-2.epub', sha: 'etag-2', size: 1002 },
  ];
  await library.applyFileList(davSource, existingFiles);
  assert.equal((await store.items.all()).length, 2, 'should start with 2 books on device');

  // Build server where author-002 fails mid-crawl
  const tree = new Map();
  tree.set('/books', [
    { href: '/books/author-001/', dir: true },
    { href: '/books/author-002/', dir: true },
  ]);
  tree.set('/books/author-001', [
    { href: '/books/author-001/book-1.epub', dir: false, etag: 'etag-1', size: 1001 },
  ]);
  installMockWebdav(tree, { failOnPath: '/books/author-002' });

  await assert.rejects(
    async () => {
      await library.sync(davSource);
    },
    /WebDAV server returned error 500/,
    'syncSource must fail when WebDAV listing stops mid-way'
  );

  const remaining = await store.items.all();
  assert.equal(remaining.length, 2, 'nothing should be removed from device when listing stops early');
});

// AC5: Given books missed by the old limit, when the library is refreshed, then they appear
await runTest('RO-122 AC5: Books previously missed by the 200-folder limit appear on refresh', async () => {
  storageMap.clear();
  idbData.clear();
  store.saveSource(davSource);

  // Simulate device state from old 200-folder limit (only first 200 books cached)
  const initial200 = [];
  for (let i = 1; i <= 200; i++) {
    initial200.push({ path: `author-${String(i).padStart(3, '0')}/book-${i}.epub`, sha: `etag-${i}`, size: 1000 + i });
  }
  await library.applyFileList(davSource, initial200);
  assert.equal((await store.items.all()).length, 200, 'should start with 200 books');

  // Server actually has 250 author folders
  const tree = new Map();
  const rootEntries = [];
  for (let i = 1; i <= 250; i++) {
    const dir = `/books/author-${String(i).padStart(3, '0')}`;
    rootEntries.push({ href: `${dir}/`, dir: true });
    tree.set(dir, [{ href: `${dir}/book-${i}.epub`, dir: false, etag: `etag-${i}`, size: 1000 + i }]);
  }
  tree.set('/books', rootEntries);
  installMockWebdav(tree);

  await library.sync(davSource);
  const allAfter = await store.items.all();
  assert.equal(allAfter.length, 250, `expected all 250 books after refresh, got ${allAfter.length}`);
  assert.ok(allAfter.some((i) => i.path === 'author-250/book-250.epub'), 'book 250 must appear after refresh');
});

console.log(`\nRO-122 WebDAV listing tests: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
