// #156: Readover's ui-themes 2.1 integration tests.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const index = read('./index.html');
const boot = read('./src/boot.js');
const css = read('./src/style.css');
const sw = read('./sw.js');
const themeSource = read('./src/theme.js');
const manifest = JSON.parse(read('./vendor/ui-themes/themes/manifest.json'));

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`PASS: ${name}`);
    passed++;
  } catch (error) {
    console.error(`FAIL: ${name}\n  ${error.message}`);
    failed++;
  }
}

test('#156.1 index loads the generated 2.1 pre-paint and token sheet before app CSS', () => {
  assert.match(index, /theme-init\.js/);
  assert.match(index, /data-app-default="earthy-forest"/);
  const init = index.indexOf('vendor/ui-themes/js/theme-init.js');
  const tokens = index.indexOf('vendor/ui-themes/themes/all.css');
  const appCss = index.indexOf('./src/style.css');
  assert.ok(init > -1 && tokens > init && appCss > tokens);
  assert.ok(!index.includes('vendor/themes/themes.css'));
});

test('#156.2 boot.js keeps the error trap and no longer reads theme preferences', () => {
  assert.match(boot, /boot-error-boundary/);
  assert.ok(!boot.includes('readover.prefs'));
  assert.ok(!boot.includes('data-theme'));
});

test('#156.3 app CSS bridges the chrome to 2.1 tokens and leaves reader themes alone', () => {
  assert.match(css, /--paper:\s*var\(--bg-canvas\)/);
  assert.match(css, /--ink:\s*var\(--text-primary\)/);
  assert.match(css, /--action:\s*var\(--accent\)/);
  assert.match(css, /--marker:\s*var\(--highlight-bg\)/);
  assert.ok(!css.includes(":root[data-mode='dark']"));
  assert.match(css, /data-reader-theme='sepia'/);
  assert.match(css, /data-reader-theme='night'/);
});

test('#156.4 the service worker caches the 2.1 runtime and theme tokens', () => {
  assert.match(sw, /readover-shell-v4\.1\.0/);
  for (const path of [
    'js/theme-init.js',
    'themes/all.css',
    'tokens/contract.css',
    'tokens/core.css',
    'themes/manifest.json',
    'js/resolve.js',
    'js/theme-engine.js',
    'js/appearance.js',
  ]) {
    assert.ok(sw.includes('vendor/ui-themes/' + path), path);
  }
  assert.ok(!sw.includes('vendor/themes/'));
  assert.match(sw, /precacheThemeTokens/);
});

test('#156.5 theme.js is an adapter over the shared engine, not a resolver', () => {
  assert.match(themeSource, /theme-engine\.js/);
  assert.match(themeSource, /appearance\.js/);
  assert.match(themeSource, /DEFAULT_VISUAL_THEME = 'earthy-forest'/);
  assert.ok(!/reading-lamp.*earthy-forest|earthy-forest.*reading-lamp/s.test(themeSource));
});

// ---- Runtime adapter test ------------------------------------------------
const dom = new JSDOM('', { url: 'http://localhost:3000/' });
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
globalThis.localStorage = window.localStorage;
globalThis.getComputedStyle = window.getComputedStyle;
globalThis.Option = window.Option;
globalThis.CustomEvent = window.CustomEvent;
globalThis.requestAnimationFrame = (fn) => fn();
window.requestAnimationFrame = globalThis.requestAnimationFrame;
window.matchMedia = () => ({
  matches: false,
  media: '',
  addEventListener() {},
  removeEventListener() {},
});
globalThis.fetch = async () => ({ ok: true, json: async () => manifest });

for (const id of ['visual-theme-select', 'theme-select', 'night-theme-select']) {
  const select = window.document.createElement('select');
  select.id = id;
  window.document.body.appendChild(select);
}

let prefs = { visualTheme: 'reading-lamp', theme: 'dark' };
const writes = [];
const { initTheme, applyThemePrefs } = await import('./src/theme.js');
const engine = await initTheme({
  getPrefs: () => ({ ...prefs }),
  setPrefs: (patch) => {
    writes.push(patch);
    prefs = { ...prefs, ...patch };
    return prefs;
  },
});

test('#156.6 a legacy/unknown visualTheme falls back to earthy-forest without an alias map', () => {
  const root = window.document.documentElement;
  assert.equal(root.dataset.theme, 'earthy-forest');
  assert.equal(root.dataset.mode, 'dark');
  assert.ok(writes.some((patch) => patch.visualTheme === 'earthy-forest'));
});

test('#156.7 current ids seed the engine and system maps to auto', async () => {
  prefs = { visualTheme: 'monograph', theme: 'system' };
  await applyThemePrefs(prefs);
  assert.equal(window.document.documentElement.dataset.theme, 'monograph');
  assert.equal(engine.getState().colorMode, 'auto');
});

test('#156.8 controls write current ids and prefs, and leave the reader theme alone', () => {
  const root = window.document.documentElement;
  root.dataset.readerTheme = 'sepia';
  writes.length = 0;
  const themeSelect = window.document.getElementById('visual-theme-select');
  themeSelect.value = 'flowery';
  themeSelect.dispatchEvent(new window.Event('change'));
  assert.equal(root.dataset.theme, 'flowery');
  assert.equal(root.dataset.readerTheme, 'sepia');
  assert.ok(writes.some((patch) => patch.visualTheme === 'flowery'));

  const modeSelect = window.document.getElementById('theme-select');
  modeSelect.value = 'dark';
  modeSelect.dispatchEvent(new window.Event('change'));
  assert.equal(root.dataset.mode, 'dark');
  assert.ok(writes.some((patch) => patch.theme === 'dark'));

  const nightSelect = window.document.getElementById('night-theme-select');
  nightSelect.value = 'magic';
  nightSelect.dispatchEvent(new window.Event('change'));
  assert.equal(engine.getState().nightThemeId, 'magic');
});

console.log(`\n#156 ui-themes integration tests: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
