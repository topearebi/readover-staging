// Regression guard for the bottom-chrome collision.
//
// Readover pins two bars to the bottom of the viewport: the view tab bar
// (`.tabbar`) and, directly above it, the one-handed quick-action row
// (`.thumb-row`, rendered at every width). The feed card's action rail
// (`.rail`) floats at the bottom-right on phones, where it was covered by the
// quick-action row, and the feed card, the toast and the shelf/notes views all
// reserved room for the tab bar alone.
//
// Everything that must sit clear of the bottom chrome reserves the single
// `--bottom-chrome` figure, so the two bars can never drift apart again.
//
// What these checks can and cannot see: they are static. They resolve the
// effective (last unconditional) value of each offset, unpack the `padding` and
// `inset` shorthands, follow grouped selectors, and refuse any rule that
// reaches for `--tabbar` outside the tab bar and the quick-action row. They
// cannot evaluate media conditions or specificity, so an override hiding in a
// media query, or one carried by a more specific selector, is beyond their
// reach; the rendered overlap is checked out of band instead.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs
  .readFileSync(new URL('./src/style.css', import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, ''); // comments would otherwise join selectors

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

/** Unconditional rules as {selector, body}: everything inside @media,
 *  @keyframes and @font-face is dropped, so a media override is never mistaken
 *  for a base value. */
function topLevelRules(text) {
  const out = [];
  let i = 0;
  while (i < text.length) {
    const open = text.indexOf('{', i);
    if (open === -1) break;
    let depth = 1;
    let j = open + 1;
    while (j < text.length && depth > 0) {
      if (text[j] === '{') depth++;
      else if (text[j] === '}') depth--;
      j++;
    }
    const selector = text.slice(i, open).trim().replace(/\s+/g, ' ');
    if (!selector.startsWith('@')) out.push({ selector, body: text.slice(open + 1, j - 1) });
    i = j;
  }
  return out;
}

/** Every rule, nested ones included, as {selector, body}. Selector text is what
 *  follows the previous `}`, which is enough to name the rule a declaration
 *  lives in. */
function everyRule(text) {
  const out = [];
  const re = /([^{}]*)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(text))) {
    out.push({ selector: m[1].split('}').pop().trim().replace(/\s+/g, ' '), body: m[2] });
  }
  return out;
}

/** Every `@media` block as {condition, body}, nested braces matched. */
function mediaBlocks(text) {
  const out = [];
  const re = /@media([^{]*)\{/g;
  let m;
  while ((m = re.exec(text))) {
    let depth = 1;
    let j = re.lastIndex;
    while (j < text.length && depth > 0) {
      if (text[j] === '{') depth++;
      else if (text[j] === '}') depth--;
      j++;
    }
    out.push({ condition: m[1].trim(), body: text.slice(re.lastIndex, j - 1), index: m.index });
  }
  return out;
}

const top = topLevelRules(css);
const declarationsIn = (body) =>
  [...body.matchAll(/(?:^|;)\s*([a-zA-Z-]+)\s*:\s*([^;]+)/g)].map((m) => ({ prop: m[1], value: m[2].trim() }));

const selectorList = (rule) => rule.selector.split(',').map((s) => s.trim());

/** The bottom component of a box shorthand: 1 or 2 values put top and bottom
 *  together, 3 or 4 values put it third. Splits on whitespace outside
 *  parentheses only, so `calc(8px + var(--x))` stays one value. */
function bottomComponent(prop, value) {
  if (prop !== 'padding' && prop !== 'inset') return value;
  const parts = [];
  let depth = 0;
  let current = '';
  for (const ch of value) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (/\s/.test(ch) && depth === 0) {
      if (current) parts.push(current);
      current = '';
    } else current += ch;
  }
  if (current) parts.push(current);
  return parts.length <= 2 ? (parts[0] ?? '') : (parts[2] ?? '');
}

/** The last unconditional offset of any of `props` that applies to `selector`,
 *  following grouped selector lists, shorthand included. */
function lastBottom(selector, props) {
  let found = null;
  for (const rule of top) {
    if (!selectorList(rule).includes(selector)) continue;
    for (const decl of declarationsIn(rule.body)) {
      if (props.includes(decl.prop)) found = { prop: decl.prop, value: bottomComponent(decl.prop, decl.value) };
    }
  }
  return found;
}

/** The last unconditional value of `prop` for `selector`. */
function lastDeclared(selector, prop) {
  const found = lastBottom(selector, [prop]);
  return found ? found.value : null;
}

const BOTTOM = ['bottom', 'inset', 'inset-block-end'];
const PADDING = ['padding', 'padding-bottom', 'padding-block-end'];

runTest('--bottom-chrome is the tab bar plus the quick-action row', () => {
  assert.equal(lastDeclared(':root', '--thumbbar'), '61px', '--thumbbar must be 61px: 44px control + 16px padding + 1px border');
  assert.equal(
    lastDeclared(':root', '--bottom-chrome'),
    'calc(var(--tabbar) + var(--thumbbar))',
    '--bottom-chrome must be calc(--tabbar + --thumbbar)',
  );
});

runTest('the quick-action row is pinned to --thumbbar', () => {
  assert.equal(
    lastDeclared('.thumb-row', 'height'),
    'var(--thumbbar)',
    '.thumb-row height must be --thumbbar so the two cannot drift',
  );
});

runTest('the card action rail, feed card, toast, shelf and notes clear the bottom chrome', () => {
  const consumers = [
    ['.rail', BOTTOM],
    ['.card', PADDING],
    ['.toast', BOTTOM],
    ['.shelf', PADDING],
    ['.notes', PADDING],
  ];
  for (const [selector, props] of consumers) {
    const found = lastBottom(selector, props);
    assert.ok(found, `${selector} must declare a ${props.join('/')} offset`);
    assert.match(
      found.value,
      /var\(--bottom-chrome\)/,
      `${selector} last sets ${found.prop}: ${found.value}, which must reserve --bottom-chrome`,
    );
  }
});

runTest('only the tab bar and the quick-action row reach for --tabbar', () => {
  // Anywhere else, reaching for --tabbar alone re-creates the overlap. This
  // scans every rule, media queries included, and names the rule it is in. A
  // rule that lists a second selector does not qualify: it would also pin that
  // selector to the tab bar.
  const offenders = [];
  for (const rule of everyRule(css)) {
    const selectors = selectorList(rule);
    const only = (...allowed) => selectors.every((s) => allowed.includes(s));
    for (const { prop, value } of declarationsIn(rule.body)) {
      if (!value.includes('var(--tabbar)')) continue;
      const ok =
        (only(':root') && prop === '--bottom-chrome') ||
        (only('.tabbar', 'nav.tabbar') && prop === 'height') ||
        (only('.thumb-row') && prop === 'bottom');
      if (!ok) offenders.push(`${rule.selector} { ${prop}: ${value} }`);
    }
  }
  assert.deepEqual(offenders, [], `use --bottom-chrome instead: ${offenders.join(' | ')}`);
});

runTest('a short viewport lays the rail flat and the card reserves its height', () => {
  const blocks = mediaBlocks(css);
  const flat = blocks.find((b) => /max-height\s*:\s*440px/.test(b.condition));
  assert.ok(flat, 'a max-height: 440px query must lay .rail out horizontally in a viewport too short for a stack');
  assert.match(flat.body, /\.rail\s*\{[^}]*flex-direction:\s*row/, '.rail must lie flat in a short viewport');
  assert.match(
    flat.body,
    /\.rail\s*\{[^}]*bottom:\s*calc\([^;]*var\(--bottom-chrome\)/,
    '.rail must re-anchor to the bottom chrome in a short viewport',
  );
  assert.match(flat.body, /\.rail\s*\{[^}]*transform:\s*none/, '.rail must drop the centring transform in a short viewport');
  assert.match(
    flat.body,
    /\.card\s*\{[^}]*padding-bottom:\s*calc\([^;]*var\(--rail-button\)[^;]*var\(--bottom-chrome\)/,
    '.card must reserve one flat rail button plus the bottom chrome',
  );
  const wide = blocks.filter((b) => /min-width\s*:\s*900px/.test(b.condition) && /\.rail\s*\{[^}]*bottom/.test(b.body));
  assert.ok(wide.length, 'a min-width: 900px rule must position .rail beside the measure');
  assert.ok(
    flat.index > wide[wide.length - 1].index,
    'the short-viewport block must follow the 900px rule, or the cascade discards it',
  );
});

runTest('a shorthand split keeps calc() values whole', () => {
  assert.equal(bottomComponent('padding', 'var(--top) 0 calc(8px + var(--bottom-chrome))'), 'calc(8px + var(--bottom-chrome))');
  assert.equal(bottomComponent('padding', 'var(--bottom-chrome)'), 'var(--bottom-chrome)');
  assert.equal(bottomComponent('padding', '1px 2px'), '1px');
  assert.equal(bottomComponent('padding', '1px 2px 3px 4px'), '3px');
});

console.log(`\nfeed rail clearance tests: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
