// RO-96 — Scripts inside a book never run.
//
// Automated evidence for every RO-96 acceptance criterion:
//   1. Reflowable EPUB with <script> does not execute.
//   2. Fixed-layout EPUB with <script> does not execute.
//   3. Inline event handlers (onerror/onload/onclick) do not execute.
//   4. App startup is CSP-clean: index.html has no inline <script>, no on*
//      attributes and no eval-like sinks; the CSP covers every startup asset.
//   5. Page turning/selection and PDF display keep their wiring (real-browser
//      checks are recorded in docs/ro-96-verification.md).
//
// The hostile books are real (minimal) EPUB zips, built in memory below and
// then read back through a small zip reader before being fed through the same
// `transformTarget` contract that foliate-js uses for reflowable and
// fixed-layout documents.

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';
import zlib from 'node:zlib';

import {
  BOOK_CSP,
  installBookSecurity,
  sanitizeBookHtml,
} from './src/viewers/book-security.js';

console.log('🛡️  Running RO-96 hostile-book CSP tests (test-ro-96-csp.js)...\n');

let total = 0;
let passed = 0;

async function test(name, fn) {
  total++;
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

/* ------------------------------------------------------------------ *
 * Tiny ZIP writer/reader: enough for a standards-compliant EPUB file.
 * ------------------------------------------------------------------ */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function makeZip(entries) {
  const parts = [];
  const central = [];
  let offset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const raw = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, 'utf8');
    const stored = Boolean(entry.store);
    const body = stored ? raw : zlib.deflateRawSync(raw);
    const crc = crc32(raw);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(stored ? 0 : 8, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    parts.push(local, name, body);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0x0800, 8);
    cd.writeUInt16LE(stored ? 0 : 8, 10);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(body.length, 20);
    cd.writeUInt32LE(raw.length, 24);
    cd.writeUInt16LE(name.length, 28);
    cd.writeUInt16LE(0, 30);
    cd.writeUInt16LE(0, 32);
    cd.writeUInt16LE(0, 34);
    cd.writeUInt16LE(0, 36);
    cd.writeUInt32LE(0, 38);
    cd.writeUInt32LE(offset, 42);
    central.push(cd, name);

    offset += local.length + name.length + body.length;
  }

  const cdBuf = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...parts, cdBuf, eocd]);
}

function readZip(buf) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(eocd >= 0, 'zip must have an end-of-central-directory record');
  const count = buf.readUInt16LE(eocd + 10);
  let ptr = buf.readUInt32LE(eocd + 16);
  const files = new Map();

  for (let i = 0; i < count; i++) {
    assert.strictEqual(buf.readUInt32LE(ptr), 0x02014b50, 'central directory entry signature');
    const method = buf.readUInt16LE(ptr + 10);
    const compSize = buf.readUInt32LE(ptr + 20);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localOffset = buf.readUInt32LE(ptr + 42);
    const name = buf.subarray(ptr + 46, ptr + 46 + nameLen).toString('utf8');

    const dataStart =
      localOffset + 30 + buf.readUInt16LE(localOffset + 26) + buf.readUInt16LE(localOffset + 28);
    const body = buf.subarray(dataStart, dataStart + compSize);
    files.set(name, method === 0 ? Buffer.from(body) : zlib.inflateRawSync(body));
    ptr += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

/* ------------------------------------------------------------------ *
 * Hostile EPUB fixtures.
 * ------------------------------------------------------------------ */

const CHAPTER_MARKER_SCRIPT = 'window.__bookScriptRan = true; parent.__bookEscaped = true;';
const CHAPTER_MARKER_HANDLER = 'window.__bookHandlerRan = true;';

function makeEpub({ fixedLayout = false } = {}) {
  const chapter = `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" lang="en">
  <head>
    <title>RO-96 hostile chapter</title>
    <style>p { color: #222; }</style>
  </head>
  <body onload="${CHAPTER_MARKER_HANDLER}">
    <h1>Hostile chapter</h1>
    <p onclick="window.__bookClickRan = true">Select me.</p>
    <img src="missing.png" onerror="window.__bookImageErrorRan = true" alt="" />
    <script>${CHAPTER_MARKER_SCRIPT}</script>
  </body>
</html>`;

  const opf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">ro-96-test-${fixedLayout ? 'fixed' : 'reflowable'}</dc:identifier>
    <dc:title>RO-96 hostile book</dc:title>
    <dc:language>en</dc:language>
    <meta property="dcterms:modified">2026-01-01T00:00:00Z</meta>
    ${fixedLayout ? '<meta property="rendition:layout">pre-paginated</meta>' : ''}
  </metadata>
  <manifest>
    <item id="chapter" href="chapter.xhtml" media-type="application/xhtml+xml" />
    <item id="evil" href="evil.js" media-type="text/javascript" />
  </manifest>
  <spine>
    <itemref idref="chapter" />
  </spine>
</package>`;

  const container = `<?xml version="1.0" encoding="utf-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml" />
  </rootfiles>
</container>`;

  const epub = makeZip([
    { name: 'mimetype', data: 'application/epub+zip', store: true },
    { name: 'META-INF/container.xml', data: container },
    { name: 'OEBPS/content.opf', data: opf },
    { name: 'OEBPS/chapter.xhtml', data: chapter },
    { name: 'OEBPS/evil.js', data: 'window.__bookScriptRan = true;' },
  ]);

  return { epub, chapter, opf, container };
}

/** Run one document through the same `data` event foliate-js dispatches. */
async function runBookDocument(book, data, type = 'application/xhtml+xml') {
  const detail = { data, type };
  book.transformEvent('data', detail);
  return await detail.data;
}

/** A small EventTarget stand-in so the contract is testable without a DOM. */
function makeBook() {
  const listeners = new Map();
  return {
    transformTarget: {
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
    },
    transformEvent(type, detail) {
      for (const fn of listeners.get(type) || []) fn({ type, detail });
    },
  };
}

/* ------------------------------------------------------------------ *
 * 1–2. Real EPUB fixtures, reflowable and fixed-layout.
 * ------------------------------------------------------------------ */

for (const fixedLayout of [false, true]) {
  const label = fixedLayout ? 'fixed-layout' : 'reflowable';
  await test(`RO-96 AC1/AC2: ${label} EPUB with <script> cannot run`, async () => {
    const { epub } = makeEpub({ fixedLayout });
    const files = readZip(epub);

    assert.strictEqual(
      files.get('mimetype').toString('utf8'),
      'application/epub+zip',
      'fixture must be a valid EPUB (uncompressed mimetype first)'
    );
    assert.ok(
      files.has('META-INF/container.xml') && files.has('OEBPS/content.opf'),
      'fixture must contain an EPUB container and package document'
    );

    const opf = files.get('OEBPS/content.opf').toString('utf8');
    assert.strictEqual(
      opf.includes('rendition:layout') && opf.includes('pre-paginated'),
      fixedLayout,
      `fixture must declare ${label} layout`
    );

    const hostile = files.get('OEBPS/chapter.xhtml').toString('utf8');
    assert.ok(hostile.includes(CHAPTER_MARKER_SCRIPT), 'fixture must contain an inline <script>');
    assert.ok(hostile.includes('onload='), 'fixture must contain an inline onload handler');

    const book = makeBook();
    assert.strictEqual(installBookSecurity(book), true, 'security hook must install on the book');

    const safe = await runBookDocument(book, hostile);
    assert.ok(!/<script\b/i.test(safe), 'no <script> element may survive in a book document');
    assert.ok(!safe.includes('__bookScriptRan'), 'the inline script body must be removed, not merely hidden');
    assert.ok(!/\son[a-z0-9_:-]+\s*=/i.test(safe), 'no inline on* handler may survive');
    assert.ok(
      /<meta[^>]+http-equiv="Content-Security-Policy"[^>]+script-src 'none'/i.test(safe),
      'book document must carry its own strict CSP'
    );
    assert.ok(safe.indexOf('Content-Security-Policy') < safe.indexOf('<h1'), 'CSP must precede book content');
    assert.ok(safe.includes('<p'), 'page text must survive sanitisation');
    assert.ok(safe.includes('<img'), 'images must survive sanitisation');
    assert.ok(safe.includes('<style>'), 'inline book styles must survive sanitisation');
    assert.ok(safe.includes('Select me.'), 'selectable text must survive sanitisation');
  });
}

/* ------------------------------------------------------------------ *
 * 3. Inline event handlers and javascript: URLs.
 * ------------------------------------------------------------------ */

await test('RO-96 AC3: inline onerror/onload/onclick and javascript: URLs cannot run', async () => {
  const hostile = `<!doctype html>
<html><head><meta charset="utf-8"><title>Hostile</title></head>
<body ONLOAD = "window.__onload = 1">
  <p onclick='window.__click = 1'>Text</p>
  <img src="missing.png" onerror=window.__error=1 />
  <a href=" JavaScript&#58;parent.__pwned=1 ">link</a>
  <a href="java&#10;script:parent.__pwned=1">newline trick</a>
  <a href="vbscript:msgbox(1)">legacy</a>
  <iframe srcdoc="<script>parent.__pwned=1</script>"></iframe>
  <svg><animate onbegin="window.__anim=1" /></svg>
</body></html>`;

  const safe = sanitizeBookHtml(hostile, 'text/html');
  assert.ok(!/\son[a-z0-9_:-]+\s*=/i.test(safe), 'all inline event handler attributes must be gone');
  assert.ok(!/javascript\s*:/i.test(safe), 'javascript: URLs must be neutralised');
  assert.ok(!/vbscript\s*:/i.test(safe), 'vbscript: URLs must be neutralised');
  assert.ok(!/\bsrcdoc\s*=/i.test(safe), 'nested srcdoc frames must be removed');
  assert.ok(!/<script\b/i.test(safe), 'no script element may survive');
  assert.ok(safe.includes('>Text<'), 'ordinary text must survive');
});

await test('RO-96 AC3: manifest script items are denied before they are loaded', () => {
  const book = makeBook();
  installBookSecurity(book);
  const detail = { type: 'text/javascript', isScript: true, allow: true };
  book.transformEvent('load', detail);
  assert.strictEqual(detail.allow, false, 'scripts from the EPUB manifest must be refused');
});

/* ------------------------------------------------------------------ *
 * 4. App startup: no inline code, no eval, CSP covers startup assets.
 * ------------------------------------------------------------------ */

const indexHtml = fs.readFileSync('./index.html', 'utf8');
const bootJs = fs.readFileSync('./src/boot.js', 'utf8');
const swJs = fs.readFileSync('./sw.js', 'utf8');

function cspPolicy() {
  const match = /<meta\b[^>]*http-equiv=["']Content-Security-Policy["'][^>]*content=(?:"([^"]*)"|'([^']*)')/i.exec(
    indexHtml
  );
  assert.ok(match, 'index.html must declare a Content-Security-Policy meta tag');
  return match[1] ?? match[2];
}

function directive(policy, name) {
  const found = policy
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.split(/\s+/)[0].toLowerCase() === name);
  assert.ok(found, `CSP must declare ${name}`);
  return found.toLowerCase();
}

await test('RO-96 AC4: index.html has zero inline <script> blocks and zero on* attributes', () => {
  const scripts = [...indexHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
  assert.ok(scripts.length >= 2, 'expected the boot and app scripts');
  for (const [, attrs, body] of scripts) {
    assert.match(attrs, /\bsrc\s*=/i, 'every <script> must be an external file');
    assert.strictEqual(body.trim(), '', 'no <script> may contain inline code');
  }
  assert.ok(
    !/\son[a-z0-9_:-]+\s*=/i.test(indexHtml),
    'index.html must contain no inline event handler attributes'
  );
  assert.ok(!/<style\b/i.test(indexHtml), 'index.html must not rely on an inline <style> block');
  assert.ok(indexHtml.includes('<script src="./src/boot.js"></script>'), 'boot.js must be an external classic script');
  assert.ok(indexHtml.includes('id="boot-clear-cache"'), 'clear-cache button must have an id, not an onclick');
  assert.ok(indexHtml.includes('id="boot-reload"'), 'reload button must have an id, not an onclick');
});

await test('RO-96 AC4: CSP locks scripts down and covers every startup asset', () => {
  const policy = cspPolicy();
  assert.strictEqual(directive(policy, 'default-src'), "default-src 'self'");
  assert.strictEqual(directive(policy, 'script-src'), "script-src 'self'");
  assert.strictEqual(directive(policy, 'object-src'), "object-src 'none'");
  assert.strictEqual(directive(policy, 'base-uri'), "base-uri 'self'");

  const script = directive(policy, 'script-src');
  for (const banned of ["'unsafe-inline'", "'unsafe-eval'", 'blob:', 'data:', '*']) {
    assert.ok(!script.includes(banned), `script-src must not contain ${banned}`);
  }

  const style = directive(policy, 'style-src');
  for (const allowed of ["'self'", "'unsafe-inline'", 'blob:', 'data:']) {
    assert.ok(style.includes(allowed), `style-src must allow ${allowed} for EPUB/PDF/UI styles`);
  }
  const img = directive(policy, 'img-src');
  for (const allowed of ["'self'", 'blob:', 'data:', 'https:']) {
    assert.ok(img.includes(allowed), `img-src must allow ${allowed} for book images and covers`);
  }
  const font = directive(policy, 'font-src');
  for (const allowed of ["'self'", 'blob:', 'data:']) {
    assert.ok(font.includes(allowed), `font-src must allow ${allowed} for Literata and embedded fonts`);
  }
  const frame = directive(policy, 'frame-src');
  for (const allowed of ["'self'", 'blob:']) {
    assert.ok(frame.includes(allowed), `frame-src must allow ${allowed} for foliate book iframes`);
  }
  const worker = directive(policy, 'worker-src');
  for (const allowed of ["'self'", 'blob:']) {
    assert.ok(worker.includes(allowed), `worker-src must allow ${allowed} for the PDF.js worker`);
  }
  assert.ok(directive(policy, 'connect-src').includes('*'), 'connect-src stays open for user sync servers');
  assert.ok(directive(policy, 'media-src').includes('blob:'), 'media-src must allow blob audio for media overlays');
});

await test('RO-96 AC4: startup asset URLs all satisfy the CSP (no self-inflicted violations)', () => {
  const policy = cspPolicy();
  const resources = [];
  for (const [, attrs] of indexHtml.matchAll(/<script\b([^>]*)>/gi)) {
    const src = /\bsrc=["']([^"']+)["']/i.exec(attrs);
    if (src) resources.push({ kind: 'script-src', url: src[1] });
  }
  for (const [, attrs] of indexHtml.matchAll(/<link\b([^>]*)>/gi)) {
    const href = /\bhref=["']([^"']+)["']/i.exec(attrs);
    if (!href) continue;
    const rel = (/\brel=["']([^"']+)["']/i.exec(attrs)?.[1] || '').toLowerCase();
    const as = (/\bas=["']([^"']+)["']/i.exec(attrs)?.[1] || '').toLowerCase();
    const kind = /stylesheet/.test(rel)
      ? 'style-src'
      : /manifest/.test(rel)
        ? 'default-src'
        : /icon/.test(rel)
          ? 'img-src'
          : as === 'font'
            ? 'font-src'
            : 'default-src';
    resources.push({ kind, url: href[1] });
  }
  assert.ok(resources.length >= 4, 'index.html must reference its startup assets');
  for (const resource of resources) {
    assert.ok(!/^https?:\/\//i.test(resource.url), `startup asset must stay same-origin: ${resource.url}`);
    assert.ok(
      resource.url.startsWith('./') || resource.url.startsWith('/'),
      `startup asset must be a self path: ${resource.url}`
    );
    assert.ok(
      directive(policy, resource.kind).includes("'self'"),
      `${resource.kind} must allow self for ${resource.url}`
    );
  }
});

await test('RO-96 AC4: no eval-like sinks anywhere in runtime code', () => {
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && full.endsWith('.js')) files.push(full);
    }
  };
  walk('./src');
  files.push('./sw.js');
  for (const file of files) {
    const code = fs.readFileSync(file, 'utf8');
    assert.ok(!/\beval\s*\(/.test(code), `${file} must not use eval()`);
    assert.ok(!/\bnew\s+Function\s*\(/.test(code), `${file} must not use new Function()`);
    assert.ok(!/set(?:Timeout|Interval)\s*\(\s*['"]/.test(code), `${file} must not use string timers`);
  }
});

await test('RO-96 AC4: boot.js owns the moved inline code and sw.js precaches it', () => {
  for (const needle of [
    'github.io',
    'ResizeObserver loop',
    '__readoverDetachBootError',
    '__readoverCspViolations',
    'boot-clear-cache',
    'boot-reload',
  ]) {
    assert.ok(bootJs.includes(needle), `boot.js must preserve ${needle}`);
  }
  assert.ok(!/onclick=/i.test(bootJs), 'boot.js must not re-introduce inline handlers');
  assert.ok(
    indexHtml.includes('vendor/ui-themes/js/theme-init.js'),
    'index.html must load the generated pre-paint theme script'
  );
  assert.ok(swJs.includes("'./src/boot.js'"), 'sw.js SHELL must precache ./src/boot.js');
  assert.ok(
    swJs.includes("'./src/viewers/book-security.js'"),
    'sw.js SHELL must precache the book security module'
  );
});

/* ------------------------------------------------------------------ *
 * 5. Page turns, highlighting and PDF display keep their wiring.
 * ------------------------------------------------------------------ */

const bookJs = fs.readFileSync('./src/viewers/book.js', 'utf8');
const pdfJs = fs.readFileSync('./src/viewers/pdf.js', 'utf8');
const coversJs = fs.readFileSync('./src/covers.js', 'utf8');
const vendorJs = fs.readFileSync('./src/lib/vendor.js', 'utf8');

await test('RO-96 AC5: book page turns, selection and highlighting stay wired', () => {
  assert.ok(bookJs.includes('installBookSecurity(book)'), 'openBook must harden the foliate book');
  assert.ok(
    bookJs.indexOf('installBookSecurity(book)') < bookJs.indexOf('view.open(book)'),
    'hardening must be installed before foliate loads any section'
  );
  assert.ok(/view\.goLeft\(\)/.test(bookJs) && /view\.goRight\(\)/.test(bookJs), 'page turn handlers must remain');
  assert.ok(bookJs.includes('selectionchange'), 'text selection must remain wired');
  assert.ok(bookJs.includes('create-overlay') && bookJs.includes('draw-annotation'), 'highlight painting must remain wired');
  assert.ok(bookJs.includes('addAnnotation'), 'saved highlights must still be drawn');
});

await test('RO-96 AC5: PDF display keeps its renderer, text layer and same-origin worker', () => {
  assert.ok(pdfJs.includes('getDocument'), 'PDF.js getDocument must remain');
  assert.ok(pdfJs.includes('page.render'), 'PDF page rendering must remain');
  assert.ok(pdfJs.includes('new lib.TextLayer'), 'PDF text layer (selection) must remain');
  assert.ok(
    pdfJs.includes('isEvalSupported: false'),
    'PDF.js must disable eval compilation so strict CSP causes no violation'
  );
  assert.ok(
    coversJs.includes('isEvalSupported: false'),
    'PDF cover extraction must also avoid eval under strict CSP'
  );
  assert.ok(vendorJs.includes('GlobalWorkerOptions.workerSrc'), 'PDF.js worker must remain configured');
  assert.ok(vendorJs.includes('new URL('), 'PDF.js worker must be a same-origin URL (covered by worker-src self)');
  assert.ok(cspPolicy().includes("worker-src 'self' blob:"), 'CSP must keep the PDF.js worker working');
});

await test('RO-96 AC5: foliate iframes keep the documented sandbox while CSP blocks scripts', () => {
  const paginator = fs.readFileSync('./vendor/foliate-js-78914ae/paginator.js', 'utf8');
  const fixed = fs.readFileSync('./vendor/foliate-js-78914ae/fixed-layout.js', 'utf8');
  for (const source of [paginator, fixed]) {
    assert.ok(
      /sandbox['"],\s*['"]allow-same-origin allow-scripts['"]/.test(source),
      'allow-scripts is retained for the WebKit 218086 event bug'
    );
  }
  // The reason it is safe to retain: every book document gets its own CSP that
  // forbids scripts entirely, in addition to the parent policy.
  assert.ok(BOOK_CSP.includes("script-src 'none'"), 'book CSP must forbid all scripts');
  assert.ok(BOOK_CSP.includes("object-src 'none'"), 'book CSP must forbid plugins');
  assert.ok(BOOK_CSP.includes("frame-src 'none'"), 'book CSP must forbid nested frames');
});

/* ------------------------------------------------------------------ */

console.log(`\n${passed}/${total} RO-96 checks passed.`);
if (process.exitCode) {
  console.error('❌ RO-96 CSP verification failed.');
} else {
  console.log('✅ RO-96: hostile books cannot run scripts or inline handlers; startup is CSP-clean.');
}
