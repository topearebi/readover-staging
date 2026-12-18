import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('./src/style.css', import.meta.url), 'utf8');

function hexToRgb(hex) {
  const h = hex.replace('#', '').trim();
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function relativeLuminance([r, g, b]) {
  const [rs, gs, bs] = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function contrastRatio(hex1, hex2) {
  const l1 = relativeLuminance(hexToRgb(hex1));
  const l2 = relativeLuminance(hexToRgb(hex2));
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

const darkTokens = {
  '--card': '#1c221f',
  '--text': '#e3e7df',
  '--healthy': '#6cc08a',
};

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL: ${name}\n  ${err.message}`);
    failed++;
  }
}

function hasDarkDockRule(expectedPropPattern) {
  const sysDarkRe = new RegExp(`@media\\s*\\(prefers-color-scheme:\\s*dark\\)[\\s\\S]*?:root:not\\(\\[data-theme=['"]light['"]\\]\\)\\s*\\.reader-dock[^{]*\\{[^}]*${expectedPropPattern}`, 'm');
  const chosenDarkRe = new RegExp(`:root\\[data-theme=['"]dark['"]\\]\\s*\\.reader-dock[^{]*\\{[^}]*${expectedPropPattern}`, 'm');
  return { sys: sysDarkRe.test(css), chosen: chosenDarkRe.test(css) };
}

// AC1: In dark theme, the reader action pill is dark (not white #fcfbf9), and --surface is not defined globally
runTest('RO-86 AC1: Reader action pill is dark in system dark and chosen dark (no global --surface)', () => {
  const rootBlock = css.match(/:root\s*\{([^}]*)\}/);
  assert.ok(rootBlock && !/--surface\s*:/.test(rootBlock[1]), 'constraint: do not define --surface globally in :root');

  const darkOverride = hasDarkDockRule('background:[^;]*var\\(--card\\b');
  assert.ok(
    darkOverride.sys && darkOverride.chosen,
    '.reader-dock must use dark --card in both system dark and chosen dark (currently falls back to white #fcfbf9)'
  );
  assert.ok(relativeLuminance(hexToRgb(darkTokens['--card'])) < 0.05, 'dark pill background must be dark');
});

// AC2 & AC3: Water and Graft (.reader-dock-btn) have >= 4.5:1 contrast in dark mode
runTest('RO-86 AC2/AC3: Water and Graft labels have >= 4.5:1 contrast on dark pill', () => {
  const btnRule = css.match(/\.reader-dock-btn\s*\{([^}]*)\}/);
  assert.ok(btnRule && /color:\s*var\(--text\b/.test(btnRule[1]), '.reader-dock-btn must use var(--text)');
  const ratio = contrastRatio(darkTokens['--text'], darkTokens['--card']);
  assert.ok(ratio >= 4.5, `Water/Graft contrast ratio must be >= 4.5:1, got ${ratio.toFixed(2)}:1`);
});

// AC4: Edit (.reader-dock-btn-primary) has >= 4.5:1 contrast in dark mode
runTest('RO-86 AC4: Edit label has >= 4.5:1 contrast on dark pill', () => {
  const primaryRule = css.match(/\.reader-dock-btn-primary\s*\{([^}]*)\}/);
  assert.ok(primaryRule && /color:\s*var\(--healthy\b/.test(primaryRule[1]), '.reader-dock-btn-primary must use var(--healthy)');
  const ratio = contrastRatio(darkTokens['--healthy'], darkTokens['--card']);
  assert.ok(ratio >= 4.5, `Edit contrast ratio must be >= 4.5:1, got ${ratio.toFixed(2)}:1`);
});

// AC5: Light theme pill looks as before
runTest('RO-86 AC5: Light theme reader action pill keeps original light background', () => {
  const baseDock = css.match(/\.reader-dock\s*\{([^}]*)\}/);
  assert.ok(baseDock && baseDock[1].includes('#fcfbf9'), 'light theme .reader-dock should keep #fcfbf9');
});

console.log(`\nRO-86 reader pill dark mode tests: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
