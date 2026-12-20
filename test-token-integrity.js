// Regression guard: no app rule may reference an undefined CSS custom property
// without a fallback. Undefined tokens silently drop their declaration, which is
// how the source-type pills lost their colour and a bulk bar lost its border.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const app = read('./src/style.css') + '\n' + read('./index.html');

const defined = new Set();
const addDefs = (text) => {
  for (const m of text.matchAll(/(--[a-z0-9-]+)\s*:/g)) defined.add(m[1]);
};
addDefs(app);
for (const f of [
  './vendor/ui-themes/tokens/contract.css',
  './vendor/ui-themes/tokens/core.css',
  './vendor/ui-themes/themes/all.css',
]) {
  try {
    addDefs(read(f));
  } catch {}
}
for (const dir of fs.readdirSync(new URL('./vendor/ui-themes/themes', import.meta.url))) {
  try {
    addDefs(read(`./vendor/ui-themes/themes/${dir}/tokens.css`));
  } catch {}
}
for (const m of read('./vendor/ui-themes/themes/manifest.json').matchAll(/"(--[a-z0-9-]+)"/g)) defined.add(m[1]);
// Set at runtime from JS on element style, so absent from any stylesheet.
for (const name of ['--tone', '--c']) defined.add(name);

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

runTest('no undefined custom property is used without a fallback', () => {
  const offenders = new Set();
  for (const m of app.matchAll(/var\((--[a-z0-9-]+)\s*([,)])/g)) {
    const [name, next] = [m[1], m[2]];
    if (defined.has(name) || next === ',') continue; // defined, or has a fallback
    offenders.add(name);
  }
  assert.equal([...offenders].join(', '), '', `undefined tokens used without a fallback: ${[...offenders].join(', ')}`);
});

runTest('legacy token names are gone', () => {
  const css = read('./src/style.css');
  assert.ok(
    !/--accent-success-text|--accent-warning-text|--mark\b/.test(css),
    'style.css still references a retired token name',
  );
});

console.log(`\ntoken integrity tests: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
