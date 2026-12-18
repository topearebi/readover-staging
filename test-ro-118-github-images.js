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

// Minimal FileReader polyfill for Node (so current buggy code runs and reproduces corruption)
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReader {
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buf) => {
        const b64 = Buffer.from(buf).toString('base64');
        this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
        if (typeof this.onloadend === 'function') this.onloadend();
      });
    }
  };
}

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
const { saveAttachment } = await import('./src/attachments.js');

const ghSource = {
  id: 'gh-test',
  type: 'github',
  name: 'Test Notes',
  owner: 'testuser',
  repo: 'test-notes',
  branch: 'main',
  token: 'stub',
};

function setupSource() {
  storageMap.clear();
  idbData.clear();
  toastMessages.length = 0;
  store.saveSource(ghSource);
  store.setPrefs({ attachmentsVault: 'same-as-note' });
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

// Build a sample binary image containing PNG magic bytes, null bytes, and all high bytes (0x80..0xFF)
const sampleImageBytes = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, // PNG signature
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, // IHDR
  0x80, 0x81, 0x9f, 0xa0, 0xc2, 0xc3, 0xfe, 0xff, // high bytes that UTF-8 encoding corrupts
]);

// Test 1: Given an image attached to a GitHub note, the file at GitHub is byte-identical.
await runTest('RO-118 AC2: GitHub image upload sends byte-identical content', async () => {
  setupSource();
  let capturedBody = null;
  let capturedUrl = null;
  globalThis.fetch = async (url, init) => {
    capturedUrl = url;
    capturedBody = JSON.parse(init.body);
    return {
      ok: true,
      status: 201,
      headers: new Headers(),
      json: async () => ({ content: { sha: 'abc123sha' } }),
    };
  };

  const blob = new Blob([sampleImageBytes], { type: 'image/png' });
  const res = await saveAttachment(ghSource, 'attachments/diagram.png', blob);

  assert.ok(capturedUrl && capturedUrl.includes('/contents/attachments/diagram.png'), 'should PUT to GitHub contents API');
  assert.ok(capturedBody && typeof capturedBody.content === 'string', 'PUT body should have base64 content');

  const uploadedBytes = new Uint8Array(Buffer.from(capturedBody.content, 'base64'));
  assert.equal(uploadedBytes.length, sampleImageBytes.length, `byte length mismatch: got ${uploadedBytes.length}, expected ${sampleImageBytes.length}`);
  assert.deepEqual(uploadedBytes, sampleImageBytes, 'uploaded bytes must be byte-identical to original image');
  assert.equal(res.uploaded, true, 'saveAttachment should report uploaded: true');
});

// Test 2: Given an upload fails, the user is told the image is not in the library.
await runTest('RO-118 AC3: Failed GitHub upload tells the user the image is not in the library', async () => {
  setupSource();
  globalThis.fetch = async () => ({
    ok: false,
    status: 500,
    headers: new Headers(),
    json: async () => ({ message: 'Internal Server Error' }),
  });

  const blob = new Blob([sampleImageBytes], { type: 'image/png' });
  const res = await saveAttachment(ghSource, 'attachments/diagram.png', blob);

  assert.equal(res.uploaded, false, 'saveAttachment should report uploaded: false on failure');
  assert.ok(toastMessages.length > 0, 'should show a toast message to the user on upload failure');
  const lastToast = toastMessages[toastMessages.length - 1].toLowerCase();
  assert.ok(
    lastToast.includes('not in') && lastToast.includes('library'),
    `toast should tell user the image is not in the library; got: "${toastMessages[toastMessages.length - 1]}"`
  );
});

console.log(`\nRO-118 GitHub image upload tests: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
