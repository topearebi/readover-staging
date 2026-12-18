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
  put: (v, outOfLineKey) => {
    const key = outOfLineKey ?? v.key ?? v.id ?? v.sha;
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
          .filter(([k]) => k.startsWith(`${name}:`))
          .map(([, v]) => v)
          .filter((v) => v[idxName] === val)
      ),
  }),
});

const mockDb = {
  transaction: (storeNames) => {
    const tx = {
      objectStore: (name) => makeStore(name),
      oncomplete: null,
      onerror: null,
    };
    queueMicrotask(() => {
      if (typeof tx.oncomplete === 'function') tx.oncomplete({});
    });
    return tx;
  },
};

globalThis.indexedDB = {
  open: () => {
    const req = { result: mockDb, onsuccess: null, onerror: null, onupgradeneeded: null };
    queueMicrotask(() => {
      if (typeof req.onsuccess === 'function') req.onsuccess({ target: req });
    });
    return req;
  },
};

// Minimal ZIP parser for stored (method 0) archives
function parseStoredZip(uint8) {
  const view = new DataView(uint8.buffer, uint8.byteOffset, uint8.byteLength);
  const dec = new TextDecoder();
  const entries = new Map();
  let pos = 0;
  while (pos + 4 <= uint8.length && view.getUint32(pos, true) === 0x04034b50) {
    const method = view.getUint16(pos + 8, true);
    assert.equal(method, 0, 'expected stored zip method 0');
    const crc = view.getUint32(pos + 14, true);
    const compSize = view.getUint32(pos + 18, true);
    const uncompSize = view.getUint32(pos + 22, true);
    assert.equal(compSize, uncompSize, 'stored entry sizes must match');
    const nameLen = view.getUint16(pos + 26, true);
    const extraLen = view.getUint16(pos + 28, true);
    const nameStart = pos + 30;
    const name = dec.decode(uint8.subarray(nameStart, nameStart + nameLen));
    const dataStart = nameStart + nameLen + extraLen;
    const data = uint8.slice(dataStart, dataStart + compSize);
    entries.set(name, { bytes: data, text: dec.decode(data), crc });
    pos = dataStart + compSize;
  }
  return entries;
}

const { makeZip } = await import('./src/lib/zip.js');
const store = await import('./src/store.js');
const library = await import('./src/library.js');

let passed = 0;
async function run(name, fn) {
  idbData.clear();
  storageMap.clear();
  await fn();
  passed++;
  console.log(`PASS: ${name}`);
}

// 1. makeZip binary, path safety, undefined guard
await run('RO-73 zip.js: binary bytes, undefined guard, path sanitization & case-insensitive dedupe', async () => {
  assert.throws(() => makeZip([{ path: 'bad.md', text: undefined }]), /Missing text or bytes/);
  const bin = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0xff, 0x10, 0x20]);
  const blob = makeZip([
    { path: '/../../secret/Note.md', text: 'first' },
    { path: 'secret\\note.md', text: 'second' },
    { path: 'img/pic.png', bytes: bin },
  ]);
  const entries = parseStoredZip(new Uint8Array(await blob.arrayBuffer()));
  assert.equal(entries.get('secret/Note.md')?.text, 'first');
  assert.equal(entries.get('secret/note-2.md')?.text, 'second');
  assert.deepEqual(entries.get('img/pic.png')?.bytes, bin);
});

// 2. Full exportLocalDataZip collector (AC2, AC3, AC4, AC5, AC6)
await run('RO-73 AC2-AC6: exportLocalDataZip collects device notes, unsent edits, binary attachments, and iOS imported folders', async () => {
  const ghId = 'gh-1';
  const iosFolderId = 'local-ios-1';
  store.saveSource({ id: library.DEVICE_ID, type: 'device', name: 'This device' });
  store.saveSource({ id: ghId, type: 'github', name: 'My Vault', owner: 'u', repo: 'r' });
  store.saveSource({ id: iosFolderId, type: 'local', mode: 'import', name: 'iOS Folder' });

  // AC2: Device-only note
  const devKey = store.keyOf(library.DEVICE_ID, 'Notes/idea.md');
  await store.items.put({ key: devKey, sourceId: library.DEVICE_ID, path: 'Notes/idea.md', sha: 'dev:1' });
  await store.content.put({ key: devKey, sourceId: library.DEVICE_ID, sha: 'dev:1', text: '# Idea\nDevice only text.' });

  // AC3: Unsent outbox edit + new note + move edits[] + local-unsent item + legacy draft
  const outKey = store.keyOf(ghId, 'Notes/edited.md');
  await store.outbox.put({
    id: '001-a',
    key: outKey,
    sourceId: ghId,
    path: 'Notes/edited.md',
    op: 'put',
    text: '# Edited\nUnsent outbox edit.',
    baseSha: 'abc123',
  });
  const unsentNewKey = store.keyOf(ghId, 'Notes/new-unsent.md');
  await store.items.put({ key: unsentNewKey, sourceId: ghId, path: 'Notes/new-unsent.md', sha: 'local-unsent:1' });
  await store.content.put({ key: unsentNewKey, sourceId: ghId, sha: 'local-unsent:1', text: 'Brand new unsent note.' });

  const moveKey = store.keyOf(ghId, 'Notes/moved.md');
  await store.outbox.put({
    id: '002-b',
    key: moveKey,
    sourceId: ghId,
    path: 'Notes/moved.md',
    op: 'move',
    text: 'Moved note text.',
    edits: [{ path: 'Notes/linked.md', text: 'Updated link text.' }],
  });

  localStorage.setItem('readover.draft', JSON.stringify({ title: 'Old Draft', body: 'Still here' }));

  // AC4 & AC5: Device-only binary image + failed-upload binary image (byte-identical)
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xfe, 0xed, 0xfa, 0xce]);
  const devImgKey = store.keyOf(library.DEVICE_ID, 'attachments/diagram.png');
  await store.blobs.put({ key: devImgKey, sourceId: library.DEVICE_ID, sha: 'att:1', blob: new Blob([pngBytes]) });

  const failBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
  const failImgKey = store.keyOf(ghId, 'attachments/failed.jpg');
  await store.blobs.put({ key: failImgKey, sourceId: ghId, sha: 'att:2', localOnly: true, blob: new Blob([failBytes]) });

  // Session book blob should be excluded
  await store.blobs.put({ key: 'session:book|big.epub', sourceId: library.DEVICE_ID, sha: 'session', blob: new Blob([new Uint8Array([1, 2, 3])]) });

  // AC6: Handle-less imported folder (iOS, mode === 'import')
  const iosBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
  const iosFileKey = store.keyOf(iosFolderId, 'books/essay.pdf');
  await store.blobs.put({ key: iosFileKey, sourceId: iosFolderId, blob: new Blob([iosBytes]) });

  const { blob, count, warnings } = await library.exportLocalDataZip();
  assert.equal(blob.type, 'application/zip');
  assert.equal(warnings.length, 0);
  assert.equal(count, 9);

  const entries = parseStoredZip(new Uint8Array(await blob.arrayBuffer()));
  // AC2
  assert.equal(entries.get('device/Notes/idea.md')?.text, '# Idea\nDevice only text.');
  // AC3
  assert.equal(entries.get('unsent/my-vault/Notes/edited.md')?.text, '# Edited\nUnsent outbox edit.');
  assert.equal(entries.get('unsent/my-vault/Notes/new-unsent.md')?.text, 'Brand new unsent note.');
  assert.equal(entries.get('unsent/my-vault/Notes/moved.md')?.text, 'Moved note text.');
  assert.equal(entries.get('unsent/my-vault/Notes/linked.md')?.text, 'Updated link text.');
  assert.equal(entries.get('unsent/legacy-draft.md')?.text, '# Old Draft\n\nStill here\n');
  // AC4 & AC5 (byte-identical)
  assert.deepEqual(entries.get('device-attachments/attachments/diagram.png')?.bytes, pngBytes);
  assert.deepEqual(entries.get('device-attachments/attachments/failed.jpg')?.bytes, failBytes);
  assert.equal(entries.has('device-attachments/big.epub'), false, 'session book blob should be excluded');
  // AC6
  assert.deepEqual(entries.get('imported-folders/ios-folder/books/essay.pdf')?.bytes, iosBytes);
  // Manifest present
  const manifest = JSON.parse(entries.get('manifest.json').text);
  assert.equal(manifest.entries.length, 9);
});

// 3. Edge cases: append partial warning, delete skipped, duplicate key dedupe, corrupt draft warning, ArrayBuffer payload
await run('RO-73 edge cases: append partial warning, delete skipped, corrupt draft, ArrayBuffer bytes', async () => {
  const ghId = 'gh-2';
  store.saveSource({ id: ghId, type: 'github', name: 'Vault 2', owner: 'u', repo: 'r2' });

  // Append without cached content -> partial warning
  await store.outbox.put({
    id: '010-a',
    key: store.keyOf(ghId, 'Highlights/book.md'),
    sourceId: ghId,
    path: 'Highlights/book.md',
    op: 'append',
    header: '# Book',
    block: '> Quote',
    createdAt: 100,
  });
  // Delete op -> skipped
  await store.outbox.put({
    id: '011-d',
    key: store.keyOf(ghId, 'Notes/deleted.md'),
    sourceId: ghId,
    path: 'Notes/deleted.md',
    op: 'delete',
    createdAt: 101,
  });
  // Corrupt legacy draft -> warning
  localStorage.setItem('readover.draft', '{bad json');

  // Pre-RO-73 failed upload (att: sha, no localOnly flag)
  const oldFailBytes = new Uint8Array([1, 2, 3, 4]);
  await store.blobs.put({
    key: store.keyOf(ghId, 'attachments/old-fail.webp'),
    sourceId: ghId,
    sha: 'att:999',
    blob: new Blob([oldFailBytes]),
  });

  const { blob, count, warnings } = await library.exportLocalDataZip();
  assert.equal(count, 2);
  assert.equal(warnings.length, 2); // partial append + corrupt draft
  const entries = parseStoredZip(new Uint8Array(await blob.arrayBuffer()));
  assert.equal(entries.has('unsent/vault-2/Highlights/book.md'), true);
  assert.equal(entries.has('unsent/vault-2/Notes/deleted.md'), false);
  assert.deepEqual(entries.get('device-attachments/attachments/old-fail.webp')?.bytes, oldFailBytes);

  // ArrayBuffer payload in makeZip
  const abZip = makeZip([{ path: 'raw.bin', bytes: oldFailBytes.buffer }]);
  const abEntries = parseStoredZip(new Uint8Array(await abZip.arrayBuffer()));
  assert.deepEqual(abEntries.get('raw.bin')?.bytes, oldFailBytes);
});

// 4. AC1: Settings button exists in index.html and settings.js triggers zip download
await run('RO-73 AC1: Export local data button is present in index.html and wired in settings.js', async () => {
  const fs = await import('node:fs');
  const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  const settingsJs = fs.readFileSync(new URL('./src/ui/settings.js', import.meta.url), 'utf8');
  assert.match(html, /id="export-local-data-btn"/);
  assert.match(html, /Export local data/);
  assert.match(settingsJs, /export-local-data-btn/);
  assert.match(settingsJs, /exportLocalDataZip/);
  assert.match(settingsJs, /URL\.revokeObjectURL/);
});

console.log(`\nRO-73 export local data tests: ${passed} passed, 0 failed`);
process.exit(0);
