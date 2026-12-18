// #156: shared ui-themes integration. One test per acceptance criterion that is built.
// AC3 (the Settings preset picker) is not built yet and has no test here.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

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

// ---- AC1: boot.js sets data-theme and data-mode before first paint ----------
function runBoot({ prefs, systemDark = false }) {
  const attrs = {};
  const sandbox = {
    location: { hostname: 'localhost' },
    localStorage: { getItem: (k) => (k === 'readover.prefs' && prefs !== undefined ? JSON.stringify(prefs) : null) },
    window: {
      matchMedia: () => ({ matches: systemDark }),
      addEventListener: () => {},
      removeEventListener: () => {},
    },
    document: {
      documentElement: { dataset: attrs },
      head: { append: () => {} },
      createElement: () => ({}),
      getElementById: () => null,
      readyState: 'complete',
      addEventListener: () => {},
    },
    navigator: {},
    console,
  };
  sandbox.window.localStorage = sandbox.localStorage;
  vm.runInNewContext(read('./src/boot.js'), sandbox);
  return attrs;
}

await runTest('#156 AC1: boot.js sets reading-lamp and the resolved mode before first paint', () => {
  assert.deepEqual(runBoot({ prefs: undefined }), { theme: 'reading-lamp', mode: 'light' });
  assert.deepEqual(runBoot({ prefs: {}, systemDark: true }), { theme: 'reading-lamp', mode: 'dark' });
  assert.deepEqual(runBoot({ prefs: { theme: 'dark' } }), { theme: 'reading-lamp', mode: 'dark' });
  assert.deepEqual(runBoot({ prefs: { theme: 'light' }, systemDark: true }), { theme: 'reading-lamp', mode: 'light' });
  assert.deepEqual(
    runBoot({ prefs: { theme: 'system', visualTheme: 'monograph-index' }, systemDark: true }),
    { theme: 'monograph-index', mode: 'dark' },
  );
});

await runTest('#156 AC1: a malformed preferences blob still gives the default theme', () => {
  const attrs = runBoot({ prefs: 'not an object' });
  assert.equal(attrs.theme, 'reading-lamp');
  assert.ok(attrs.mode === 'light' || attrs.mode === 'dark');
});

// ---- AC2, AC4: theme.js delegates to the vendored controller -----------------
const dom = new JSDOM(
  `<!DOCTYPE html><html><head>
    <meta name="theme-color" content="#000000" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)">
  </head><body><div class="reader" data-reader-theme="sepia"></div></body></html>`,
  { url: 'http://localhost:3000/' },
);
globalThis.window = dom.window;
globalThis.document = dom.window.document;
let systemDark = false;
dom.window.matchMedia = () => ({ matches: systemDark, addEventListener() {}, removeEventListener() {} });

let theme;
try {
  theme = await import('./src/theme.js');
} catch (err) {
  console.error(`FAIL: #156 AC2: src/theme.js could not be loaded\n  ${err.message}`);
  failed++;
}

const root = document.documentElement;
const metaColors = () => [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.getAttribute('content'));

if (theme) {
  await runTest('#156 AC2: an unset or unknown visualTheme falls back to reading-lamp', () => {
    theme.applyThemePrefs({ theme: 'light' });
    assert.equal(root.dataset.theme, 'reading-lamp');
    theme.applyThemePrefs({ theme: 'light', visualTheme: 'no-such-theme' });
    assert.equal(root.dataset.theme, 'reading-lamp');
    theme.applyThemePrefs({ theme: 'light', visualTheme: 'tabbed-manual' });
    assert.equal(root.dataset.theme, 'tabbed-manual');
  });

  await runTest('#156 AC2: theme-color follows the preset and the resolved mode', () => {
    theme.applyThemePrefs({ theme: 'light', visualTheme: 'reading-lamp' });
    assert.deepEqual(metaColors(), ['#2e5b4f', '#2e5b4f']);
    theme.applyThemePrefs({ theme: 'dark', visualTheme: 'reading-lamp' });
    assert.deepEqual(metaColors(), ['#141816', '#141816']);
    theme.applyThemePrefs({ theme: 'light', visualTheme: 'monograph-index' });
    assert.deepEqual(metaColors(), ['#162032', '#162032']);
    systemDark = true;
    theme.applyThemePrefs({ theme: 'system', visualTheme: 'reading-lamp' });
    assert.equal(root.dataset.mode, 'dark');
    assert.deepEqual(metaColors(), ['#141816', '#141816']);
    systemDark = false;
  });

  await runTest('#156 AC2: applyTheme() in app.js hands the prefs to theme.js and owns nothing else', () => {
    const app = read('./src/app.js');
    const fn = app.match(/function applyTheme\(\) \{([\s\S]*?)\n\}/);
    assert.ok(fn, 'applyTheme() not found in src/app.js');
    assert.match(fn[1], /applyThemePrefs\(\s*store\.getPrefs\(\)\s*\)/);
    assert.ok(!/theme-color|dataset\.(theme|mode)/.test(fn[1]), 'applyTheme() must not set attributes or theme-color itself');
    assert.match(app, /import \{[^}]*applyThemePrefs[^}]*\} from '\.\/theme\.js'/);
  });

  await runTest('#156 AC4: switching preset or mode updates the page at once and leaves data-reader-theme alone', () => {
    const reader = document.querySelector('.reader');
    root.dataset.readerTheme = 'night';
    for (const prefs of [
      { theme: 'light', visualTheme: 'reading-lamp' },
      { theme: 'dark', visualTheme: 'reading-lamp' },
      { theme: 'dark', visualTheme: 'tabbed-manual' },
      { theme: 'light', visualTheme: 'monograph-index' },
    ]) {
      theme.applyThemePrefs(prefs);
      assert.equal(root.dataset.theme, prefs.visualTheme);
      assert.equal(root.dataset.mode, prefs.theme);
      assert.equal(reader.dataset.readerTheme, 'sepia');
      assert.equal(root.dataset.readerTheme, 'night');
    }
  });
}

// ---- AC5: the theme files are cached and nothing is fetched from outside -----
await runTest('#156 AC5: sw.js SHELL caches both vendored theme files, and they exist', () => {
  const sw = read('./sw.js');
  const shell = sw.match(/const SHELL = \[([\s\S]*?)\];/)[1];
  for (const f of ['./vendor/themes/themes.css', './vendor/themes/theme-controller.js', './src/theme.js']) {
    assert.ok(shell.includes(`'${f}'`), `${f} missing from SHELL`);
    assert.ok(fs.existsSync(new URL(f, import.meta.url)), `${f} does not exist`);
  }
});

await runTest('#156 AC5: the vendored theme files and theme.js make no external requests', () => {
  for (const f of ['./vendor/themes/themes.css', './vendor/themes/theme-controller.js', './src/theme.js']) {
    const text = read(f).replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!/(https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}/i.test(text.replace(/^\s*\/\/.*$/gm, '')), `${f} references an external URL`);
    assert.ok(!/@import|fetch\(|XMLHttpRequest/.test(text), `${f} loads something at runtime`);
  }
  assert.match(read('./index.html'), /<link rel="stylesheet" href="\.\/vendor\/themes\/themes\.css"/);
});

// The vendored files must match the shared source. The source repo sits next to
// this one on the owner's machine; in CI it is absent, so this is reported, not faked.
const source = new URL('../ui-themes/dist/', import.meta.url);
if (fs.existsSync(source)) {
  await runTest('#156 AC5: vendor/themes matches ../ui-themes/dist', () => {
    for (const f of ['themes.css', 'theme-controller.js']) {
      assert.equal(
        read(`./vendor/themes/${f}`),
        fs.readFileSync(new URL(f, source), 'utf8'),
        `vendor/themes/${f} differs from ../ui-themes/dist/${f}; run node scripts/sync.mjs there`,
      );
    }
  });
} else {
  console.log('SKIP: #156 AC5: ../ui-themes is not checked out here, so vendor/themes was not compared to its source');
}

console.log(`\n#156 ui-themes integration tests: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
