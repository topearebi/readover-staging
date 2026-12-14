// RO-97 — Note text in citation cards is never run as code.
//
// Automated evidence for every RO-97 acceptance criterion. `transformCitationCards`
// builds a citation card from a blockquote plus the note's own metadata; the text it
// copies is user-supplied, so it must land in the card as text and never as markup:
//
//   1. `book_title` with hostile markup renders as literal text in the
//      "Jump to passage" button and injects no elements.
//   2. The source note title (`targetTitle` / `targetLink`) renders as literal
//      text in the citation source link and injects no elements.
//   3. The page number (`noteMeta.locator.page`) renders as literal text in the
//      button's location detail and injects no elements.
//   4. The chapter name (`noteAnchor.chapter`) renders as literal text in the
//      button's location detail and injects no elements.
//   5. The quote body's `rawText` fallback is assigned as text (never parsed as
//      HTML), a card whose fields all carry markup still executes and injects
//      nothing, and the card's DOM structure and classes are unchanged.
//
// The hostile strings are built as DOM text (element.textContent), never by
// interpolating into an HTML string, so the fixture itself cannot inject anything.

import fs from 'node:fs';
import assert from 'node:assert';
import { JSDOM } from 'jsdom';

console.log('🛡️  Running RO-97 citation-card escape tests (test-ro-97-citation-escape.js)...\n');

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
 * Browser environment. reader.js pulls in the library and store modules,
 * which open IndexedDB at import time, so the globals must exist first.
 * ------------------------------------------------------------------ */

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'https://readover.test/' });
const { window } = dom;

globalThis.window = window;
for (const key of [
  'document',
  'history',
  'location',
  'localStorage',
  'sessionStorage',
  'Event',
  'CustomEvent',
  'Node',
  'Element',
  'HTMLElement',
  'DocumentFragment',
  'Comment',
  'Text',
  'DOMParser',
  'XMLSerializer',
  'getComputedStyle',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'CSS',
]) {
  const value = window[key];
  if (value === undefined) continue;
  try {
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  } catch {
    try {
      globalThis[key] = value;
    } catch {}
  }
}
try {
  Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true, writable: true });
} catch {
  try {
    globalThis.navigator = window.navigator;
  } catch {}
}

const idbMemory = new Map();
globalThis.indexedDB = {
  open: () => {
    function makeReq(resultVal = null) {
      const r = { onsuccess: null, onerror: null, result: resultVal };
      setTimeout(() => {
        if (typeof r.onsuccess === 'function') r.onsuccess({ target: r });
      }, 0);
      return r;
    }
    const mockStore = (name) => ({
      get: (k) => makeReq(idbMemory.get(`${name}:${k}`) || null),
      put: (v) => {
        const k = v?.key || v?.id || v?.sha;
        if (k) idbMemory.set(`${name}:${k}`, v);
        return makeReq(k);
      },
      delete: (k) => {
        idbMemory.delete(`${name}:${k}`);
        return makeReq(null);
      },
      getAll: () =>
        makeReq(Array.from(idbMemory.entries()).filter(([k]) => k.startsWith(`${name}:`)).map(([, v]) => v)),
      clear: () => {
        for (const k of idbMemory.keys()) {
          if (k.startsWith(`${name}:`)) idbMemory.delete(k);
        }
        return makeReq(null);
      },
      index: () => ({
        get: (k) => makeReq(idbMemory.get(`${name}:${k}`) || null),
        getAll: () =>
          makeReq(Array.from(idbMemory.entries()).filter(([k]) => k.startsWith(`${name}:`)).map(([, v]) => v)),
        getAllKeys: () =>
          makeReq(Array.from(idbMemory.keys()).filter((k) => k.startsWith(`${name}:`)).map((k) => k.slice(name.length + 1))),
      }),
    });
    const mockDb = {
      close: () => {},
      createObjectStore: (name) => mockStore(name),
      transaction: (storeNames) => {
        const primary = Array.isArray(storeNames) ? storeNames[0] : storeNames;
        const tx = {
          objectStore: (name) => mockStore(name || primary),
          oncomplete: null,
          onerror: null,
          onabort: null,
        };
        setTimeout(() => {
          if (typeof tx.oncomplete === 'function') tx.oncomplete();
        }, 0);
        return tx;
      },
    };
    const openReq = { onupgradeneeded: null, onsuccess: null, onerror: null, result: mockDb };
    setTimeout(() => {
      if (typeof openReq.onsuccess === 'function') openReq.onsuccess({ target: openReq });
    }, 0);
    return openReq;
  },
};

globalThis.confirm = () => true;
globalThis.alert = () => {};

const { transformCitationCards } = await import('./src/ui/reader.js');
const readerSource = fs.readFileSync('./src/ui/reader.js', 'utf8');

assert.strictEqual(
  typeof transformCitationCards,
  'function',
  'src/ui/reader.js must export transformCitationCards for automated tests'
);

/* ------------------------------------------------------------------ *
 * Fixtures and helpers.
 * ------------------------------------------------------------------ */

// Every filter/trick a note could carry: an erroring image, an element and a script.
const HOSTILE =
  '<img src=x onerror="window.__ro97Pwned=1"><b>bold</b><script>window.__ro97Script=1</script>';

/** Build a callout blockquote. All user text goes in through textContent. */
function makeBlockquote({ quote = 'A quoted passage.', sourceTitle, target = 'Notes/Source note.md' } = {}) {
  const bq = window.document.createElement('blockquote');

  const callout = window.document.createElement('p');
  callout.textContent = '[!quote]';
  bq.appendChild(callout);

  const body = window.document.createElement('p');
  body.textContent = quote;
  bq.appendChild(body);

  const attribution = window.document.createElement('p');
  attribution.append('— ');
  if (sourceTitle !== undefined) {
    const link = window.document.createElement('a');
    link.className = 'wikilink';
    link.setAttribute('data-wikilink', target);
    link.textContent = sourceTitle;
    attribution.appendChild(link);
  }
  bq.appendChild(attribution);

  return bq;
}

/** Run the real transform over one blockquote and return the produced card. */
function renderCard({ quote, sourceTitle, target, noteAnchor = null, noteMeta = null } = {}) {
  const root = window.document.createElement('div');
  root.appendChild(makeBlockquote({ quote, sourceTitle, target }));
  transformCitationCards(root, noteAnchor, noteMeta);

  const card = root.querySelector('.citation-card');
  assert.ok(card, 'a blockquote callout must become a .citation-card');
  return {
    root,
    card,
    sourceLink: card.querySelector('.citation-source-link'),
    jumpBtn: card.querySelector('.btn-jump-source'),
    small: card.querySelector('.btn-jump-source small'),
    quoteBody: card.querySelector('.citation-card-quote'),
    meta: card.querySelector('.citation-card-meta'),
  };
}

/** Any element in `scope` that only hostile markup could have created. */
function injectedElements(scope) {
  const bannedTags = new Set(['IMG', 'SCRIPT', 'IFRAME', 'SVG', 'OBJECT', 'EMBED', 'STYLE', 'FORM', 'INPUT', 'TEXTAREA']);
  return [...scope.querySelectorAll('*')].filter(
    (el) =>
      bannedTags.has(el.tagName.toUpperCase()) ||
      el.hasAttribute('onerror') ||
      el.hasAttribute('onclick') ||
      el.hasAttribute('onload')
  );
}

function assertNoInjection(scope, label) {
  const found = injectedElements(scope);
  const names = found.map((el) => el.tagName.toLowerCase());
  assert.strictEqual(found.length, 0, `${label} must inject no elements (found: ${names.join(', ')})`);
}

/** assert the hostile text is present verbatim as text, not interpreted. */
function assertLiteralText(node, expected, label) {
  assert.ok(node, `${label} must exist`);
  assert.strictEqual(node.textContent, expected, `${label} must render the hostile string verbatim as text`);
  assertNoInjection(node, label);
}

const windowFlags = () => ({
  pwned: window.__ro97Pwned,
  script: window.__ro97Script,
});

/* ================================================================== *
 * AC1 — book_title
 * ================================================================== */

await test('RO-97 AC1: markup in book_title is literal text in the jump button, with no injected elements', () => {
  const { jumpBtn, card } = renderCard({
    sourceTitle: 'A source note',
    noteMeta: { book_ref: 'books/hostile.epub', book_title: HOSTILE, locator: { cfi: 'epubcfi(/6/4)' } },
  });

  assert.ok(jumpBtn, 'the book reference must produce a .btn-jump-source button');
  assertLiteralText(jumpBtn.querySelector('b'), HOSTILE, 'the book title <b>');
  assert.strictEqual(jumpBtn.querySelectorAll('b').length, 1, 'exactly one <b> (the book title) may exist');
  assert.ok(jumpBtn.textContent.includes(HOSTILE), 'the literal title must appear in the button text');
  assertNoInjection(card, 'the citation card');
  assert.strictEqual(jumpBtn.getAttribute('data-book'), 'books/hostile.epub', 'the book reference must be kept');
  assert.strictEqual(jumpBtn.getAttribute('data-at'), 'epubcfi(/6/4)', 'the book locator must be kept');
  assert.deepStrictEqual(windowFlags(), { pwned: undefined, script: undefined }, 'no hostile code may run');
});

/* ================================================================== *
 * AC2 — source note title
 * ================================================================== */

await test('RO-97 AC2: markup in the source note title is literal text in the source link, with no injected elements', () => {
  const { sourceLink, card } = renderCard({
    sourceTitle: HOSTILE,
    target: 'Notes/Source note.md',
    noteMeta: { book_ref: 'books/hostile.epub', book_title: 'Hostile book', locator: { cfi: 'epubcfi(/6/4)' } },
  });

  assert.ok(sourceLink, 'a wikilink source must produce a .citation-source-link');
  assertLiteralText(sourceLink.querySelector('.citation-source-title'), HOSTILE, 'the source title span');
  assert.strictEqual(sourceLink.querySelectorAll('.citation-source-title').length, 1, 'exactly one source title span');
  assert.ok(sourceLink.textContent.includes(HOSTILE), 'the literal title must appear in the source link text');
  assert.strictEqual(sourceLink.getAttribute('data-wikilink'), 'Notes/Source note.md', 'the note link must be kept');
  assert.strictEqual(sourceLink.getAttribute('role'), 'link', 'the link role must be kept');
  assert.strictEqual(sourceLink.getAttribute('tabindex'), '0', 'the link must stay keyboard reachable');
  assertNoInjection(card, 'the citation card');
  assert.deepStrictEqual(windowFlags(), { pwned: undefined, script: undefined }, 'no hostile code may run');
});

/* ================================================================== *
 * AC3 — page number
 * ================================================================== */

await test('RO-97 AC3: markup in the page number is literal text in the location detail, with no injected elements', () => {
  const { jumpBtn, small, card } = renderCard({
    sourceTitle: 'A source note',
    noteMeta: { book_ref: 'books/hostile.epub', book_title: 'Hostile book', locator: { page: HOSTILE, cfi: 'epubcfi(/6/4)' } },
  });

  assert.ok(jumpBtn, 'the book reference must produce a jump button');
  assert.ok(small, 'a page number must render as a <small> location detail');
  assertLiteralText(small, `(p. ${HOSTILE})`, 'the page-number location detail');
  assert.strictEqual(small.children.length, 0, 'the location detail must contain text only');
  assert.ok(jumpBtn.textContent.includes(`p. ${HOSTILE}`), 'the literal page number must appear in the button text');
  assertNoInjection(card, 'the citation card');
  assert.deepStrictEqual(windowFlags(), { pwned: undefined, script: undefined }, 'no hostile code may run');
});

/* ================================================================== *
 * AC4 — chapter name
 * ================================================================== */

await test('RO-97 AC4: markup in the chapter name is literal text in the location detail, with no injected elements', () => {
  const { jumpBtn, small, card } = renderCard({
    sourceTitle: 'A source note',
    noteAnchor: { book: 'books/hostile.epub', at: 'epubcfi(/6/4)', chapter: HOSTILE },
    noteMeta: { book_ref: 'books/hostile.epub', book_title: 'Hostile book' },
  });

  assert.ok(jumpBtn, 'the book anchor must produce a jump button');
  assert.ok(small, 'a chapter name must render as a <small> location detail');
  assertLiteralText(small, `(${HOSTILE})`, 'the chapter-name location detail');
  assert.strictEqual(small.children.length, 0, 'the location detail must contain text only');
  assert.ok(jumpBtn.textContent.includes(`(${HOSTILE})`), 'the literal chapter name must appear in the button text');
  assertNoInjection(card, 'the citation card');
  assert.deepStrictEqual(windowFlags(), { pwned: undefined, script: undefined }, 'no hostile code may run');
});

await test('RO-97 AC4: a chapter name from the note anchor alone (exported note) is escaped too', () => {
  const { jumpBtn, small } = renderCard({
    sourceTitle: 'A source note',
    noteAnchor: { book: 'books/hostile.epub', chapter: HOSTILE },
  });

  assert.ok(jumpBtn, 'a note anchor with a book must produce a jump button');
  assert.ok(small, 'the chapter name must render as a <small> location detail');
  assertLiteralText(small, `(${HOSTILE})`, 'the chapter-name location detail');
  assert.strictEqual(small.children.length, 0, 'the location detail must contain text only');
});

/* ================================================================== *
 * AC5 — rawText fallback, and the card structure stays the same
 * ================================================================== */

await test('RO-97 AC5: the quote body rawText fallback is assigned as text, never parsed as HTML', () => {
  // A blockquote that has text but whose innerHTML trims to nothing cannot be
  // produced from a real DOM, so the defensive fallback is verified in the source:
  // the only way rawText reaches the quote body is textContent.
  assert.match(
    readerSource,
    /quoteBody\.textContent\s*=\s*rawText\.trim\(\)/,
    'the rawText fallback must assign quoteBody.textContent'
  );
  assert.ok(
    !/quoteBody\.innerHTML\s*=\s*clone\.innerHTML\.trim\(\)\s*\|\|\s*rawText/.test(readerSource),
    'rawText must never be interpolated into innerHTML'
  );

  // The sanitised quote keeps its markup; only the raw fallback is text.
  const { quoteBody } = renderCard({ quote: 'Ordinary quoted passage.', sourceTitle: 'A source note' });
  assert.ok(quoteBody, 'the card must contain a quote body');
  assert.strictEqual(quoteBody.textContent.trim(), 'Ordinary quoted passage.', 'the quote text must be preserved');
  assert.ok(quoteBody.querySelector('p'), 'the sanitised quote markup must be preserved');

  // Quoted text that looks like markup is still text and creates no elements.
  const hostileQuote = renderCard({ quote: HOSTILE, sourceTitle: 'A source note' });
  assert.strictEqual(hostileQuote.quoteBody.textContent.trim(), HOSTILE, 'quoted markup must stay literal text');
  assertNoInjection(hostileQuote.quoteBody, 'the quote body');
});

await test('RO-97 AC5: citation card structure and classes are unchanged', () => {
  const { root, card, sourceLink, jumpBtn, quoteBody, meta } = renderCard({
    quote: 'A quoted passage.',
    sourceTitle: 'A source note',
    noteMeta: { book_ref: 'books/hostile.epub', book_title: 'Hostile book', locator: { page: '42' } },
  });

  assert.strictEqual(card.tagName, 'FIGURE', 'the card must stay a <figure>');
  assert.strictEqual(card.className, 'citation-card', 'the card class must be unchanged');
  assert.ok(card.querySelector('.citation-card-head'), 'the card head must be kept');
  assert.ok(card.querySelector('.citation-card-head .citation-card-label'), 'the head label must be kept');
  assert.ok(card.querySelector('.citation-glyph'), 'the label glyph must be kept');
  assert.strictEqual(card.querySelector('.citation-kicker').textContent, 'Cited Evidence', 'the kicker text must be kept');
  assert.ok(sourceLink, 'the source link must be kept');
  assert.ok(sourceLink.querySelector('.citation-arrow'), 'the source arrow must be kept');
  assert.strictEqual(quoteBody.tagName, 'BLOCKQUOTE', 'the quote body must stay a <blockquote>');
  assert.strictEqual(quoteBody.className, 'citation-card-quote', 'the quote body class must be unchanged');
  assert.ok(meta, 'the attribution caption must be kept');
  assert.ok(meta.querySelector('.citation-dash'), 'the attribution dash must be kept');
  assert.ok(meta.querySelector('.citation-attribution'), 'the attribution text must be kept');
  assert.ok(card.querySelector('.citation-jump-wrap'), 'the jump row must be kept');
  assert.ok(jumpBtn.querySelector('.jump-icon'), 'the jump icon must be kept');
  assert.ok(jumpBtn.querySelector('.jump-arrow'), 'the jump arrow must be kept');
  assert.strictEqual(root.querySelectorAll('blockquote').length, 1, 'the original blockquote must be replaced, not duplicated');
  assertNoInjection(card, 'the citation card');
});

await test('RO-97 AC5: a card with hostile text in every field executes nothing and injects nothing', () => {
  const { card, jumpBtn, sourceLink } = renderCard({
    quote: HOSTILE,
    sourceTitle: HOSTILE,
    noteMeta: { book_ref: 'books/hostile.epub', book_title: HOSTILE, locator: { page: HOSTILE, cfi: 'epubcfi(/6/4)' } },
  });

  assert.ok(jumpBtn && sourceLink, 'the card must keep its source link and jump button');
  assert.strictEqual(jumpBtn.querySelector('b').textContent, HOSTILE, 'the book title must stay text');
  assert.strictEqual(sourceLink.querySelector('.citation-source-title').textContent, HOSTILE, 'the source title must stay text');
  assert.strictEqual(jumpBtn.querySelector('small').textContent, `(p. ${HOSTILE})`, 'the page number must stay text');
  assert.strictEqual(card.querySelectorAll('script, img, [onerror], [onclick], [onload]').length, 0, 'nothing may execute');
  assert.deepStrictEqual(windowFlags(), { pwned: undefined, script: undefined }, 'no hostile code may run');
});

/* ------------------------------------------------------------------ */

console.log(`\n${passed}/${total} RO-97 checks passed.`);
if (process.exitCode) {
  console.error('❌ RO-97 citation-card escape verification failed.');
} else {
  console.log('✅ RO-97: book title, source title, page number and chapter name always render as plain text.');
}

// The store and outbox modules start timers at import time; leave once the checks are done.
process.exit(process.exitCode || 0);
