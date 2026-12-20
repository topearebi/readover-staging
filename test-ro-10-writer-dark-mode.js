import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('./src/style.css', import.meta.url), 'utf8');
const rootBlock = css.match(/:root\s*\{([^}]*)\}/);
assert.ok(rootBlock, 'style.css must define a :root bridge');

let passed = 0;
let failed = 0;
function runTest(name, fn) {
  try {
    fn();
    console.log(`PASS: ${name}`);
    passed++;
  } catch (error) {
    console.error(`FAIL: ${name}\n  ${error.message}`);
    failed++;
  }
}

runTest('RO-10: writer chrome uses the shared theme tokens', () => {
  assert.ok(/--paper:\s*var\(--bg-canvas\)/.test(rootBlock[1]), '--paper must map to --bg-canvas');
  assert.ok(/--ink:\s*var\(--text-primary\)/.test(rootBlock[1]), '--ink must map to --text-primary');
  assert.ok(/--card:\s*var\(--bg-surface\)/.test(rootBlock[1]), '--card must map to --bg-surface');

  const canvas = css.match(/#writer-canvas,\s*\.writer-canvas\s*\{([^}]*)\}/);
  assert.ok(canvas && /background:\s*var\(--paper\b/.test(canvas[1]), 'writer canvas must use --paper');

  const header = css.match(/\.writer-header\s*\{([^}]*)\}/);
  assert.ok(header && /background:[^;]*var\(--paper\b/.test(header[1]), 'writer header must use --paper');

  const title = css.match(/\.writer-title\s*\{([^}]*)\}/);
  const body = css.match(/\.writer-body\s*\{([^}]*)\}/);
  assert.ok(title && /color:\s*var\(--ink\b/.test(title[1]), 'writer title must use --ink');
  assert.ok(body && /color:\s*var\(--ink\b/.test(body[1]), 'writer body must use --ink');
});

runTest('RO-10: dark mode comes from ui-themes, not a local override block', () => {
  assert.ok(!css.includes(":root[data-mode='dark']"), 'no local data-mode dark block');
  assert.ok(!/@media\s*\(prefers-color-scheme:\s*dark\)/.test(css), 'no local system dark block');
  const bar = css.match(/\.writer-accessory-bar\s*\{([^}]*)\}/);
  assert.ok(bar && /var\(--card\b/.test(bar[1]), 'writer accessory bar must use --card');
});

console.log(`RO-10 writer theme tests: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
