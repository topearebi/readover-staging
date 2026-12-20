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

runTest('RO-86: reader dock surfaces use the shared theme tokens', () => {
  assert.ok(!/--surface\s*:/.test(rootBlock[1]), 'no local --surface token');
  const dock = css.match(/\.reader-dock\s*\{([^}]*)\}/);
  assert.ok(dock && /background:[^;]*var\(--card\b/.test(dock[1]), 'reader dock must use --card');
});

runTest('RO-86: reader dock labels use the shared ink and status tokens', () => {
  const btn = css.match(/\.reader-dock-btn\s*\{([^}]*)\}/);
  assert.ok(btn && /color:\s*var\(--text\b/.test(btn[1]), 'reader dock button must use --text');
  const primary = css.match(/\.reader-dock-btn-primary\s*\{([^}]*)\}/);
  assert.ok(primary && /color:\s*var\(--healthy\b/.test(primary[1]), 'primary action must use --healthy');
});

runTest('RO-86: no local dark override for the reader dock', () => {
  assert.ok(!css.includes(":root[data-mode='dark'] .reader-dock"), 'no local dock dark block');
  assert.ok(!/@media\s*\(prefers-color-scheme:\s*dark\)\s*\{[^}]*reader-dock/s.test(css), 'no system dark dock block');
});

console.log(`RO-86 reader theme tests: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
