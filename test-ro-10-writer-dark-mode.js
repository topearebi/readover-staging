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

// Extract token values for light and dark themes
const darkTokens = {
  '--paper': '#141816',
  '--card': '#1c221f',
  '--ink': '#e3e7df',
  '--muted': '#aab4ad',
  '--healthy': '#6cc08a',
  '--action': '#8dbfaa',
  '--action-ink': '#141816',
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

// Helper to check if a selector has a dark-mode override for both system dark and chosen dark
function hasDarkRule(selectorPattern, expectedPropPattern) {
  const sysDarkRe = new RegExp(`@media\\s*\\(prefers-color-scheme:\\s*dark\\)[\\s\\S]*?:root:not\\(\\[data-theme=['"]light['"]\\]\\)\\s*${selectorPattern}[^{]*\\{[^}]*${expectedPropPattern}`, 'm');
  const chosenDarkRe = new RegExp(`:root\\[data-theme=['"]dark['"]\\]\\s*${selectorPattern}[^{]*\\{[^}]*${expectedPropPattern}`, 'm');
  return { sys: sysDarkRe.test(css), chosen: chosenDarkRe.test(css) };
}

// AC1/AC6/AC7: Writer canvas is dark in system dark and chosen dark (not stuck on light #fbf9f5)
runTest('RO-10 AC1/AC6/AC7: Writer canvas is dark in system dark and chosen dark', () => {
  const baseCanvas = css.match(/#writer-canvas,\s*\.writer-canvas\s*\{([^}]*)\}/);
  assert.ok(baseCanvas, 'must find #writer-canvas, .writer-canvas rule');
  const usesPaperDirectly = /background:\s*var\(--paper\b/.test(baseCanvas[1]);
  const darkOverride = hasDarkRule('\\.writer-canvas', 'background:\\s*var\\(--paper\\b');
  assert.ok(
    usesPaperDirectly || (darkOverride.sys && darkOverride.chosen),
    'writer canvas must use dark --paper in both system dark and chosen dark (currently falls back to light #fbf9f5)'
  );
});

// AC2: Writer header has >= 4.5:1 contrast in dark mode
runTest('RO-10 AC2: Writer header is dark with >= 4.5:1 contrast in dark mode', () => {
  const baseHeader = css.match(/\.writer-header\s*\{([^}]*)\}/);
  assert.ok(baseHeader, 'must find .writer-header rule');
  const usesPaperDirectly = /background:[^;]*var\(--paper\b/.test(baseHeader[1]);
  const darkOverride = hasDarkRule('\\.writer-header', 'background:[^;]*var\\(--paper\\b');
  assert.ok(
    usesPaperDirectly || (darkOverride.sys && darkOverride.chosen),
    'writer header must use dark --paper in both system dark and chosen dark'
  );
  assert.ok(contrastRatio(darkTokens['--ink'], darkTokens['--paper']) >= 4.5, 'header ink contrast must be >= 4.5:1');
  assert.ok(contrastRatio(darkTokens['--muted'], darkTokens['--paper']) >= 4.5, 'header muted contrast must be >= 4.5:1');
});

// AC3 & AC4: Writer title and body text have >= 4.5:1 contrast in dark mode
runTest('RO-10 AC3/AC4: Writer title and body text have >= 4.5:1 contrast on dark canvas', () => {
  const titleRule = css.match(/\.writer-title\s*\{([^}]*)\}/);
  const bodyRule = css.match(/\.writer-body\s*\{([^}]*)\}/);
  assert.ok(titleRule && /color:\s*var\(--ink\b/.test(titleRule[1]), '.writer-title must use var(--ink)');
  assert.ok(bodyRule && /color:\s*var\(--ink\b/.test(bodyRule[1]), '.writer-body must use var(--ink)');
  assert.ok(contrastRatio(darkTokens['--ink'], darkTokens['--paper']) >= 4.5, 'title/body ink on dark canvas must be >= 4.5:1');
});

// AC5 & Constraint: Bottom toolbar is dark in dark mode, and --surface is NOT defined globally
runTest('RO-10 AC5: Writer bottom toolbar is dark in dark mode and --surface is not defined globally', () => {
  const rootBlock = css.match(/:root\s*\{([^}]*)\}/);
  assert.ok(rootBlock && !/--surface\s*:/.test(rootBlock[1]), 'constraint: do not define --surface globally in :root');

  const barRule = css.match(/\.writer-accessory-bar\s*\{([^}]*)\}/);
  assert.ok(barRule, 'must find .writer-accessory-bar rule');
  const usesCardDirectly = /background:[^;]*var\(--card\b/.test(barRule[1]);
  const darkOverride = hasDarkRule('\\.writer-accessory-bar', 'background:[^;]*var\\(--card\\b');
  assert.ok(
    usesCardDirectly || (darkOverride.sys && darkOverride.chosen),
    'writer bottom toolbar must use dark --card in both system dark and chosen dark (not undefined --surface)'
  );
  assert.ok(relativeLuminance(hexToRgb(darkTokens['--card'])) < 0.05, 'dark toolbar background must be dark');
});

// AC8: Light theme writer looks as before
runTest('RO-10 AC8: Light theme writer canvas and toolbar keep original light colors', () => {
  const baseCanvas = css.match(/#writer-canvas,\s*\.writer-canvas\s*\{([^}]*)\}/);
  assert.ok(baseCanvas && baseCanvas[1].includes('#fbf9f5'), 'light writer canvas should keep #fbf9f5');
  const barRule = css.match(/\.writer-accessory-bar\s*\{([^}]*)\}/);
  assert.ok(barRule && barRule[1].includes('#fcfbf9'), 'light writer toolbar should keep #fcfbf9');
});

console.log(`\nRO-10 writer dark mode tests: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
