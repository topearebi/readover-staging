// Regression guard: filled controls must use a fill token with its matching
// "-ink" partner, never white text over a "--status-*-text" token.
//
// A "--status-*-text" token is a *foreground* colour for labels on a surface
// (ui-themes contract). Using it as a solid background, with hardcoded #ffffff
// on it, reads fine in day mode but collapses to ~1.5:1 in night mode.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('./src/style.css', import.meta.url), 'utf8');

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

/** The declaration block of the first rule whose selector matches exactly. */
function block(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = css.match(new RegExp(escaped + '\\s*\\{([^}]*)\\}', 's'));
  return m ? m[1] : null;
}

const noWhite = (decl, where) => {
  assert.ok(decl, `${where} rule must exist`);
  assert.ok(!/#(?:fff|ffffff)\b/i.test(decl), `${where} must not use literal white text`);
};

runTest('writer Done button uses the action fill/ink pair, not white on green', () => {
  const decl = block('.writer-done-btn');
  noWhite(decl, '.writer-done-btn');
  assert.ok(!/--healthy\b/.test(decl), '.writer-done-btn must not fill with --healthy (a -text token)');
  if (/\bbackground\s*:/.test(decl)) {
    assert.ok(/background:[^;]*var\(--(accent|action)\b/.test(decl), '.writer-done-btn background must be an action fill');
    assert.ok(/color:[^;]*var\(--(accent-ink|action-ink)\b/.test(decl), '.writer-done-btn color must be the matching ink');
  }
});

runTest('staging Commit button pairs its fill with -ink', () => {
  const decl = block('.btn-staging-commit');
  noWhite(decl, '.btn-staging-commit');
  assert.ok(/background:[^;]*var\(--(accent|action)\b/.test(decl), '.btn-staging-commit background must be an action fill');
  assert.ok(/color:[^;]*var\(--(accent-ink|action-ink)\b/.test(decl), '.btn-staging-commit color must be the matching ink');
});

runTest('danger button pairs its fill with -ink', () => {
  const decl = block('.btn-danger');
  noWhite(decl, '.btn-danger');
  assert.ok(/background:[^;]*var\(--status-err\b/.test(decl), '.btn-danger background must be --status-err');
  assert.ok(/color:[^;]*var\(--status-err-ink\b/.test(decl), '.btn-danger color must be --status-err-ink');
});

runTest('service-worker update button pairs its fill with -ink', () => {
  const decl = block('.sw-update-btn');
  noWhite(decl, '.sw-update-btn');
  assert.ok(/background:[^;]*var\(--(accent|action)\b/.test(decl), '.sw-update-btn background must be an action fill');
  assert.ok(/color:[^;]*var\(--(accent-ink|action-ink)\b/.test(decl), '.sw-update-btn color must be the matching ink');
});

runTest('diagnostics badges pair each status fill with -ink', () => {
  const pairs = { pass: 'ok', warn: 'warn', fail: 'err' };
  for (const [name, status] of Object.entries(pairs)) {
    const decl = block(`.diag-status-${name} .diag-badge`);
    noWhite(decl, `.diag-status-${name} .diag-badge`);
    assert.ok(
      new RegExp(`background:[^;]*var\\(--status-${status}\\b`).test(decl),
      `.diag-status-${name} .diag-badge background must be --status-${status}`,
    );
    assert.ok(
      new RegExp(`color:[^;]*var\\(--status-${status}-ink\\b`).test(decl),
      `.diag-status-${name} .diag-badge color must be --status-${status}-ink`,
    );
  }
});

runTest('no rule puts white text on a theme fill', () => {
  const blocks = css.match(/\{([^{}]*)\}/g) || [];
  const fillToken = /var\(--(?:accent|action|status-(?:ok|err|warn|info)|healthy|thirsty|wilting|danger|status-[a-z]+-text)\b/;
  const hasWhiteText = /color:\s*#(?:fff|ffffff)\b/i;
  for (const b of blocks) {
    if (!hasWhiteText.test(b)) continue;
    const bg = b.match(/background(?:-color)?:\s*([^;]+);/);
    assert.ok(
      !(bg && fillToken.test(bg[1])),
      `found white text on a theme-token fill: ${b.trim().slice(0, 100)}`,
    );
  }
});

console.log(`\nui-themes fill/ink contrast tests: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
