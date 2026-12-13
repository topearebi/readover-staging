import fs from 'node:fs';
import assert from 'node:assert';
import { JSDOM } from 'jsdom';

/**
 * RO-90: An update never reloads the app while you are working.
 *
 * One test per acceptance criterion. Criterion 1 is the failing run: before the
 * fix, installing a new version reloads an open page. These tests drive
 * src/sw-update.js with a mock service worker registration and a jsdom document.
 */

console.log('🧪 Running Service Worker Update Test Suite (test-sw-update.js)...\n');

let totalTests = 0;
let passedTests = 0;

function test(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

const swSrc = fs.readFileSync('./sw.js', 'utf8');

/**
 * A document with the update banner, the writer's real structure (a container
 * that carries `hidden`/`inert`, with the title and body inside) and a sheet
 * textarea.
 */
function makeDoc() {
  const dom = new JSDOM(`<!DOCTYPE html><html><body>
    <aside id="sw-update-banner" hidden>
      <span class="sw-update-text">An update to Readover <span id="sw-update-version"></span> is ready</span>
      <button type="button" id="sw-update-btn">Update now</button>
      <button type="button" id="sw-dismiss-btn">✕</button>
    </aside>
    <div id="writer-canvas">
      <input id="writer-title" />
      <textarea id="writer-body"></textarea>
    </div>
    <textarea id="sheet-text"></textarea>
  </body></html>`);
  return dom.window.document;
}

/** A mock navigator.serviceWorker that can fire controllerchange. */
function makeSW(controller = {}) {
  const listeners = new Map();
  return {
    controller,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type) {
      for (const fn of listeners.get(type) || []) fn({ type });
    },
  };
}

/** A mock ServiceWorkerRegistration. */
function makeRegistration({ waiting = null } = {}) {
  const listeners = new Map();
  return {
    waiting,
    installing: null,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type) {
      for (const fn of listeners.get(type) || []) fn({ type });
    },
  };
}

/** A mock installing worker that can fire statechange. */
function makeWorker(state) {
  const listeners = new Map();
  return {
    state,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type) {
      for (const fn of listeners.get(type) || []) fn({ type });
    },
  };
}

const { initSwUpdate, hasUnsavedWriting } = await import('./src/sw-update.js');

// overlay.js reads window/document at module load, so give it a jsdom global
// before importing it. The tests above pass their own document explicitly.
const overlayDom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'https://example.com/' });
globalThis.window = overlayDom.window;
globalThis.document = overlayDom.window.document;
globalThis.history = overlayDom.window.history;
globalThis.CSS = overlayDom.window.CSS;
const { pushOverlay } = await import('./src/ui/overlay.js');

/* =========================================================================
   Criterion 2: a new version is installed, the open page is not reloaded.
   ========================================================================= */
console.log('--- Criterion 2: install waits, an unrequested controllerchange does not reload ---');

/** Remove comments so the check is about code, not prose. */
function stripComments(code) {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

test('criterion 2: the worker install does not call skipWaiting', () => {
  const start = swSrc.indexOf("addEventListener('install'");
  assert.ok(start >= 0, 'sw.js must register an install listener');
  const end = swSrc.indexOf('\n});', start);
  assert.ok(end > start, 'sw.js install listener must be a complete block');
  const installBlock = stripComments(swSrc.slice(start, end));
  assert.ok(!/skipWaiting/.test(installBlock), 'install must not call skipWaiting');
  assert.ok(swSrc.includes('SKIP_WAITING'), 'sw.js must keep the SKIP_WAITING message handler');
  assert.ok(swSrc.includes('clients.claim()'), 'sw.js must keep clients.claim()');
  assert.ok(swSrc.includes("'./src/sw-update.js'"), 'sw.js SHELL must precache ./src/sw-update.js');
});

test('criterion 2: a controllerchange nobody asked for does not reload', () => {
  const doc = makeDoc();
  const sw = makeSW();
  let reloads = 0;
  initSwUpdate({ registration: makeRegistration(), navigator: { serviceWorker: sw }, document: doc, reload: () => reloads++ });
  sw.dispatch('controllerchange');
  assert.strictEqual(reloads, 0, 'an unrequested controllerchange must not reload');
});

/* =========================================================================
   Criterion 3: a waiting or newly installed version shows the banner.
   ========================================================================= */
console.log('\n--- Criterion 3: the update banner appears ---');

test('criterion 3: a waiting worker shows the banner', () => {
  const doc = makeDoc();
  const sw = makeSW();
  initSwUpdate({ registration: makeRegistration({ waiting: { postMessage() {} } }), navigator: { serviceWorker: sw }, document: doc, reload: () => {} });
  const banner = doc.getElementById('sw-update-banner');
  assert.strictEqual(banner.hidden, false, 'banner must be shown when a worker is waiting');
});

test('criterion 3: a newly installed worker shows the banner', () => {
  const doc = makeDoc();
  const sw = makeSW({}); // there is a previous controller
  const reg = makeRegistration();
  initSwUpdate({ registration: reg, navigator: { serviceWorker: sw }, document: doc, reload: () => {} });
  const worker = makeWorker('installing');
  reg.installing = worker;
  reg.dispatch('updatefound');
  worker.state = 'installed';
  worker.dispatch('statechange');
  const banner = doc.getElementById('sw-update-banner');
  assert.strictEqual(banner.hidden, false, 'banner must be shown when a new worker installs');
});

/* =========================================================================
   Criterion 4: "Update now" reloads on the new version.
   ========================================================================= */
console.log('\n--- Criterion 4: Update now sends SKIP_WAITING and reloads once ---');

test('criterion 4: tapping Update now sends SKIP_WAITING and the following controllerchange reloads once', () => {
  const doc = makeDoc();
  const sw = makeSW();
  const messages = [];
  let reloads = 0;
  initSwUpdate({
    registration: makeRegistration({ waiting: { postMessage: (m) => messages.push(m) } }),
    navigator: { serviceWorker: sw },
    document: doc,
    reload: () => reloads++,
  });
  doc.getElementById('sw-update-btn').click();
  assert.deepStrictEqual(messages, [{ type: 'SKIP_WAITING' }], 'Update now must send SKIP_WAITING');
  sw.dispatch('controllerchange');
  assert.strictEqual(reloads, 1, 'the following controllerchange must reload once');
  sw.dispatch('controllerchange');
  assert.strictEqual(reloads, 1, 'a second controllerchange must not reload again');
});

/* =========================================================================
   Criterion 5: dismissing keeps the current page running.
   ========================================================================= */
console.log('\n--- Criterion 5: dismissing hides the banner and nothing reloads ---');

test('criterion 5: dismissing hides the banner and nothing reloads', () => {
  const doc = makeDoc();
  const sw = makeSW();
  let reloads = 0;
  initSwUpdate({ registration: makeRegistration({ waiting: { postMessage() {} } }), navigator: { serviceWorker: sw }, document: doc, reload: () => reloads++ });
  const banner = doc.getElementById('sw-update-banner');
  assert.strictEqual(banner.hidden, false, 'banner must be shown first');
  doc.getElementById('sw-dismiss-btn').click();
  assert.strictEqual(banner.hidden, true, 'dismiss must hide the banner');
  sw.dispatch('controllerchange');
  assert.strictEqual(reloads, 0, 'dismissing must not reload');
});

/* =========================================================================
   Criterion 6: unsaved writing blocks the update.
   ========================================================================= */
console.log('\n--- Criterion 6: unsaved writing blocks Update now ---');

test('criterion 6: with text in the writer, Update now sends nothing and does not reload', () => {
  const doc = makeDoc();
  const sw = makeSW();
  const messages = [];
  let reloads = 0;
  let toasts = 0;
  initSwUpdate({
    registration: makeRegistration({ waiting: { postMessage: (m) => messages.push(m) } }),
    navigator: { serviceWorker: sw },
    document: doc,
    reload: () => reloads++,
    toast: () => toasts++,
  });
  doc.getElementById('writer-title').value = 'A draft title';
  doc.getElementById('sw-update-btn').click();
  assert.strictEqual(messages.length, 0, 'must not send SKIP_WAITING with unsaved writing');
  assert.strictEqual(reloads, 0, 'must not reload with unsaved writing');
  assert.strictEqual(toasts, 1, 'must tell the user to save or discard');
});

test('criterion 6: with text in a sheet textarea, Update now sends nothing and does not reload', () => {
  const doc = makeDoc();
  const sw = makeSW();
  const messages = [];
  let reloads = 0;
  let toasts = 0;
  initSwUpdate({
    registration: makeRegistration({ waiting: { postMessage: (m) => messages.push(m) } }),
    navigator: { serviceWorker: sw },
    document: doc,
    reload: () => reloads++,
    toast: () => toasts++,
  });
  doc.getElementById('sheet-text').value = 'Some writing';
  doc.getElementById('sw-update-btn').click();
  assert.strictEqual(messages.length, 0, 'must not send SKIP_WAITING with unsaved writing');
  assert.strictEqual(reloads, 0, 'must not reload with unsaved writing');
  assert.strictEqual(toasts, 1, 'must tell the user to save or discard');
});

test('criterion 6: hasUnsavedWriting sees a contenteditable with text', () => {
  const doc = makeDoc();
  const div = doc.createElement('div');
  div.setAttribute('contenteditable', '');
  div.textContent = 'Typed in place';
  doc.body.appendChild(div);
  assert.strictEqual(hasUnsavedWriting(doc), true, 'a contenteditable with text counts as unsaved writing');
});

/* =========================================================================
   Criterion 7: a first visit does not reload itself.
   ========================================================================= */
console.log('\n--- Criterion 7: a first visit does not reload itself ---');

test('criterion 7: with no previous controller, controllerchange does not reload', () => {
  const doc = makeDoc();
  const sw = makeSW(null); // first visit: no controller
  let reloads = 0;
  initSwUpdate({ registration: makeRegistration(), navigator: { serviceWorker: sw }, document: doc, reload: () => reloads++ });
  sw.dispatch('controllerchange');
  assert.strictEqual(reloads, 0, 'a first visit must not reload itself');
});

/* =========================================================================
   Also: a second tab does not reload when the first one updates.
   ========================================================================= */
console.log('\n--- Also: a second tab keeps running when the first one updates ---');

test('a second tab does not reload when the first one updates', () => {
  const docA = makeDoc();
  const docB = makeDoc();
  const swA = makeSW();
  const swB = makeSW();
  let reloadsA = 0;
  let reloadsB = 0;
  initSwUpdate({ registration: makeRegistration({ waiting: { postMessage() {} } }), navigator: { serviceWorker: swA }, document: docA, reload: () => reloadsA++ });
  initSwUpdate({ registration: makeRegistration({ waiting: { postMessage() {} } }), navigator: { serviceWorker: swB }, document: docB, reload: () => reloadsB++ });
  docA.getElementById('sw-update-btn').click(); // tab A asks to update
  swA.dispatch('controllerchange');
  swB.dispatch('controllerchange'); // tab B never asked
  assert.strictEqual(reloadsA, 1, 'the tab that asked must reload');
  assert.strictEqual(reloadsB, 0, 'the other tab must keep running');
  assert.strictEqual(docB.getElementById('sw-update-banner').hidden, false, 'the other tab keeps its banner');
});

/* =========================================================================
   Review fixes (2026-12-13): closed writer, inert writer, banner over overlays.
   ========================================================================= */
console.log('\n--- Review fixes: closed writer, inert writer, banner over overlays ---');

test('review fix 1: a hidden writer with a title and body does not block Update now', () => {
  const doc = makeDoc();
  const sw = makeSW();
  const messages = [];
  let reloads = 0;
  let toasts = 0;
  initSwUpdate({
    registration: makeRegistration({ waiting: { postMessage: (m) => messages.push(m) } }),
    navigator: { serviceWorker: sw },
    document: doc,
    reload: () => reloads++,
    toast: () => toasts++,
  });
  const canvas = doc.getElementById('writer-canvas');
  canvas.hidden = true; // the writer was closed; its text was discarded
  doc.getElementById('writer-title').value = 'A discarded title';
  doc.getElementById('writer-body').value = 'Discarded body';
  doc.getElementById('sw-update-btn').click();
  assert.deepStrictEqual(messages, [{ type: 'SKIP_WAITING' }], 'a closed writer must not block the update');
  assert.strictEqual(toasts, 0, 'must not warn about discarded writing');
});

test('review fix 2: writing in an inert (not hidden) writer blocks Update now', () => {
  const doc = makeDoc();
  const sw = makeSW();
  const messages = [];
  let reloads = 0;
  let toasts = 0;
  initSwUpdate({
    registration: makeRegistration({ waiting: { postMessage: (m) => messages.push(m) } }),
    navigator: { serviceWorker: sw },
    document: doc,
    reload: () => reloads++,
    toast: () => toasts++,
  });
  const canvas = doc.getElementById('writer-canvas');
  // An overlay sits over the writer, making the container inert (a real browser
  // reflects `el.inert = true` to the attribute); the text is still unsaved.
  canvas.setAttribute('inert', '');
  doc.getElementById('writer-body').value = 'Some body text';
  doc.getElementById('sw-update-btn').click();
  assert.strictEqual(messages.length, 0, 'must not send SKIP_WAITING with unsaved writing behind an overlay');
  assert.strictEqual(reloads, 0, 'must not reload');
  assert.strictEqual(toasts, 1, 'must tell the user to save or discard');
});

test('review fix 3: an overlay does not make the update banner inert', () => {
  const doc = globalThis.document;
  doc.body.innerHTML = `
    <aside id="sw-update-banner" hidden></aside>
    <div id="overlay"></div>`;
  const overlayEl = doc.getElementById('overlay');
  pushOverlay(() => {}, { element: overlayEl });
  const banner = doc.getElementById('sw-update-banner');
  assert.ok(!banner.inert, 'the banner must stay tappable over a full-screen overlay');
});

/* =========================================================================
   Review fixes, second round (2026-12-13): toast above writer, narrow banner.
   ========================================================================= */
console.log('\n--- Review fixes, second round: toast above writer, narrow banner ---');

const styleSrc = fs.readFileSync('./src/style.css', 'utf8');

test('review fix 4: toast z-index is above the writer canvas', () => {
  const toastMatch = styleSrc.match(/\.toast\s*\{[^}]*z-index:\s*(\d+)/);
  const writerMatch = styleSrc.match(/\.writer-canvas\s*\{[^}]*z-index:\s*(\d+)/);
  assert.ok(toastMatch, 'src/style.css must define z-index on .toast');
  assert.ok(writerMatch, 'src/style.css must define z-index on .writer-canvas');
  assert.ok(
    Number(toastMatch[1]) > Number(writerMatch[1]),
    `toast z-index (${toastMatch[1]}) must be above writer-canvas z-index (${writerMatch[1]})`,
  );
});

test('review fix 5: update banner has a width rule that keeps it inside the viewport', () => {
  const bannerMatch = styleSrc.match(/\.sw-update-banner\s*\{([^}]*)\}/);
  assert.ok(bannerMatch, 'src/style.css must define .sw-update-banner');
  assert.ok(
    /max-width\s*:\s*calc\(100(?:vw|%)\s*-/.test(bannerMatch[1]),
    '.sw-update-banner must cap its width inside the viewport',
  );
  const contentMatch = styleSrc.match(/\.sw-update-content\s*\{([^}]*)\}/);
  assert.ok(contentMatch, 'src/style.css must define .sw-update-content');
  assert.ok(
    !/white-space\s*:\s*nowrap/.test(contentMatch[1]),
    '.sw-update-content must allow text to wrap on narrow screens',
  );
});

console.log(`\n${passedTests}/${totalTests} service worker update checks passed.`);
process.exit(process.exitCode || 0);
