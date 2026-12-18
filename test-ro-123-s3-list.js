import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

// Provide DOMParser for S3 ListObjectsV2 XML parsing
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
const s3 = await import('./src/sources/s3.js');

const s3Source = {
  id: 'r2-test',
  type: 'r2',
  name: 'Test R2',
  endpoint: 'https://r2.example.com',
  bucket: 'my-books',
  region: 'auto',
  accessKeyId: 'stub-access',
  secretAccessKey: 'stub-secret',
};

function makeListV2Xml(keys, nextToken = null) {
  const contents = keys
    .map(
      (k, idx) =>
        `<Contents><Key>${k}</Key><Size>${1000 + idx}</Size><ETag>"etag-${k}"</ETag></Contents>`
    )
    .join('');
  const truncated = nextToken ? 'true' : 'false';
  const tokenXml = nextToken ? `<NextContinuationToken>${nextToken}</NextContinuationToken>` : '';
  return `<?xml version="1.0" encoding="UTF-8"?><ListBucketResult><IsTruncated>${truncated}</IsTruncated>${tokenXml}${contents}</ListBucketResult>`;
}

/** Install a mock S3/R2 server that paginates 1,000 keys per page. */
function installMockS3(totalCount, { failOnPage = null } = {}) {
  const allKeys = [];
  for (let i = 1; i <= totalCount; i++) {
    allKeys.push(`books/book-${String(i).padStart(4, '0')}.epub`);
  }
  const pageSize = 1000;
  globalThis.fetch = async (url) => {
    const u = new URL(url);
    const token = u.searchParams.get('continuation-token');
    const pageIndex = token ? Number(token.replace('page-', '')) : 0;
    if (failOnPage !== null && pageIndex === failOnPage) {
      return { ok: false, status: 500, text: async () => 'Internal Server Error' };
    }
    const start = pageIndex * pageSize;
    const slice = allKeys.slice(start, start + pageSize);
    const nextToken = start + pageSize < allKeys.length ? `page-${pageIndex + 1}` : null;
    return {
      ok: true,
      status: 200,
      text: async () => makeListV2Xml(slice, nextToken),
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

// AC2: Given more than 1,000 files, every supported file is listed
await runTest('RO-123 AC2: 1,500 files across 2 pages are all listed', async () => {
  installMockS3(1500);
  const files = await s3.listFiles(s3Source);
  assert.equal(files.length, 1500, `expected 1500 files, got ${files.length}`);
  assert.equal(files[1499].path, 'books/book-1500.epub');
});

// AC3: Given more than 2,000 files, every supported file is listed
await runTest('RO-123 AC3: 2,500 files across 3 pages are all listed', async () => {
  installMockS3(2500);
  const files = await s3.listFiles(s3Source);
  assert.equal(files.length, 2500, `expected 2500 files, got ${files.length}`);
  assert.equal(files[2499].path, 'books/book-2500.epub');
});

// AC4: Given a later page fails, nothing is removed from the device
await runTest('RO-123 AC4: Failure on page 2 throws and removes nothing from device', async () => {
  storageMap.clear();
  idbData.clear();
  store.saveSource(s3Source);

  // Seed 2 existing books on the device
  await library.applyFileList(s3Source, [
    { path: 'books/book-0001.epub', sha: 'etag-books/book-0001.epub', size: 1000 },
    { path: 'books/book-1500.epub', sha: 'etag-books/book-1500.epub', size: 1500 },
  ]);
  assert.equal((await store.items.all()).length, 2, 'should start with 2 books');

  installMockS3(1500, { failOnPage: 1 });
  await assert.rejects(
    async () => {
      await library.sync(s3Source);
    },
    /S3\/R2 listing failed with status 500/,
    'sync must fail when page 2 fails'
  );

  const remaining = await store.items.all();
  assert.equal(remaining.length, 2, 'nothing should be removed from device when a later page fails');
});

// AC5: Given books missed by the old 1,000-file limit, when refreshed, they appear
await runTest('RO-123 AC5: Books missed by old 1,000-file limit appear on refresh', async () => {
  storageMap.clear();
  idbData.clear();
  store.saveSource(s3Source);

  const initial1000 = [];
  for (let i = 1; i <= 1000; i++) {
    const p = `books/book-${String(i).padStart(4, '0')}.epub`;
    initial1000.push({ path: p, sha: `etag-${p}`, size: 1000 + i });
  }
  await library.applyFileList(s3Source, initial1000);
  assert.equal((await store.items.all()).length, 1000, 'should start with 1000 books');

  installMockS3(1200);
  await library.sync(s3Source);
  const allAfter = await store.items.all();
  assert.equal(allAfter.length, 1200, `expected 1200 books after refresh, got ${allAfter.length}`);
  assert.ok(allAfter.some((i) => i.path === 'books/book-1200.epub'), 'book 1200 must appear after refresh');
});

console.log(`\nRO-123 S3/R2 listing tests: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
