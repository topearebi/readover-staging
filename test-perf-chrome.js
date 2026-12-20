// Regression guard for the performance pass:
//  - no backdrop-filter on static chrome (it recomputes every scroll frame and
//    DESIGN.md bans it; only the two compact floating pills may keep it);
//  - no `transition: all` (names the animated properties instead);
//  - blob-backed cover images are revoked when their container is replaced.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const css = read('./src/style.css');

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

function block(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = css.match(new RegExp(escaped + '\\s*\\{([^}]*)\\}', 's'));
  return m ? m[1] : null;
}

runTest('static chrome carries no backdrop-filter', () => {
  const banned = [
    '.topbar',
    '.tabbar',
    '.reader-doc .reader-bar',
    '.writer-header',
    '.writer-accessory-bar',
    '.staging-banner',
    '.thumb-row',
    '.shelf-book-menu-btn',
    '.shelf-cloud-badge',
  ];
  for (const sel of banned) {
    const decl = block(sel);
    assert.ok(decl, `${sel} rule must exist`);
    assert.ok(!/backdrop-filter/.test(decl), `${sel} must not use backdrop-filter`);
  }
});

runTest('transition: all is not used', () => {
  assert.ok(!/transition:\s*all\b/.test(css), 'name the animated properties instead of transition: all');
});

runTest('blob images are revoked on teardown', () => {
  for (const f of ['./src/ui/shelf.js', './src/ui/observatory.js', './src/ui/card.js', './src/ui/reader.js', './src/app.js']) {
    assert.ok(/revokeBlobImages/.test(read(f)), `${f} must release blob object URLs`);
  }
  assert.ok(/img\._objUrl\s*=/.test(read('./src/ui/card.js')), 'resolveImages must mark each image object URL');
  for (const f of ['./src/ui/shelf.js', './src/ui/observatory.js']) {
    assert.ok(
      !/URL\.createObjectURL\(/.test(read(f)),
      `${f} must build covers with blobImage() so their URLs can be revoked`,
    );
  }
});

console.log(`\nperformance chrome tests: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
