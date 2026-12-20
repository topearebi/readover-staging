// Regression guard: heading outline.
//
// - The landing page must not skip heading levels (the hero h1 was followed
//   straight by h3 sample-card titles) and must carry exactly one h1.
// - The app shell must expose exactly one h1 (the persistent, visually-hidden
//   view heading) so each view has a top-level heading instead of starting at h2.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const levels = (html) => [...html.matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));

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

runTest('landing outline has one h1 and skips no level', () => {
  const ls = levels(read('./landing/index.html'));
  assert.equal(ls.filter((l) => l === 1).length, 1, 'landing must have exactly one h1');
  let prev = 0;
  for (const l of ls) {
    assert.ok(l <= prev + 1, `landing skips from h${prev} to h${l}`);
    prev = l;
  }
});

runTest('app shell has exactly one h1: the view heading', () => {
  const html = read('./index.html');
  const h1s = html.match(/<h1\b[^>]*>/gi) || [];
  assert.equal(h1s.length, 1, `app shell must have exactly one h1, found ${h1s.length}`);
  assert.match(h1s[0], /id="view-heading"/, 'the app h1 must be the #view-heading element');
  assert.match(h1s[0], /class="sr"/, 'the view heading must be visually hidden');
});

runTest('views do not compete with the view heading', () => {
  assert.ok(!/el\('h1'/.test(read('./src/ui/shelf.js')), 'shelf must not create its own h1');
  assert.ok(!/el\('h1'/.test(read('./src/ui/notes.js')), 'notes must not create its own h1');
  assert.ok(
    !/el\('h3', \{\}, 'Your garden is ready to grow'\)/.test(read('./src/ui/notes.js')),
    'the notes empty-state heading must not skip to h3',
  );
});

console.log(`\nheading outline tests: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
