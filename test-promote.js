// The promotion script against throwaway local repositories.
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promote } from './scripts/promote.mjs';

// Importing the script has already dropped git's variables. Refuse to run otherwise, because this test
// commits and reconfigures whatever repository they point at. Global hooks and signing are ignored too.
assert.ok(!Object.keys(process.env).some((n) => n.startsWith('GIT_') && !/^GIT_(SSH|ASKPASS)/.test(n)));
process.env.GIT_CONFIG_GLOBAL = '/dev/null';
process.env.GIT_CONFIG_NOSYSTEM = '1';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'promote-test-'));
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const write = (dir, files) => {
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
};
const commit = (dir, message) => {
  git(dir, 'add', '-f', '-A');
  git(dir, 'commit', '-q', '-m', message);
};
const repoWith = (name, files) => {
  const bare = path.join(root, `${name}.git`);
  const work = path.join(root, name);
  git(root, 'init', '-q', '--bare', '-b', 'main', bare);
  git(root, 'init', '-q', '-b', 'main', work);
  git(work, 'config', 'user.name', 'Test');
  git(work, 'config', 'user.email', 'test@example.invalid');
  git(work, 'config', 'commit.gpgsign', 'false');
  git(work, 'config', 'tag.gpgsign', 'false');
  write(work, files);
  commit(work, 'start');
  git(work, 'remote', 'add', 'origin', bare);
  git(work, 'push', '-q', 'origin', 'main');
  return { bare, work };
};

try {
  const production = repoWith('production', {
    CNAME: 'live.example', '.gitignore': 'vendor\n', 'README.md': 'production readme',
    'src/old.js': 'old', 'notes.txt': 'not ours to delete',
  });
  const dev = repoWith('dev', {
    'index.html': '<p>new</p>', '404.html': '404', 'sw.js': 'sw', 'manifest.json': '{}', '.nojekyll': '',
    'src/a.js': 'a', 'vendor/v.js': 'v', 'icons/i.svg': '<svg/>',
    CNAME: 'wrong.example', 'README.md': 'staging readme', 'spec.md': 'plans',
    'package.json': JSON.stringify({ scripts: { test: 'node -e 0' } }),
  }).work;
  git(dev, 'remote', 'add', 'production', production.bare);
  git(dev, 'tag', 'v1');
  git(dev, 'push', '-q', 'origin', 'v1');
  const live = () => git(production.bare, 'rev-parse', 'main');
  const before = live();

  const out = path.join(root, 'out');
  const result = promote(dev, 'v1', out);
  const read = (f) => fs.readFileSync(path.join(out, f), 'utf8');
  assert.strictEqual(read('CNAME'), 'live.example');
  assert.strictEqual(read('README.md'), 'production readme');
  assert.strictEqual(read('notes.txt'), 'not ours to delete');
  assert.strictEqual(read('index.html'), '<p>new</p>');
  assert.strictEqual(git(out, 'ls-files', 'vendor/v.js').trim(), 'vendor/v.js', 'ignored folders are still committed');
  assert.ok(!fs.existsSync(path.join(out, 'src/old.js')));
  assert.ok(!fs.existsSync(path.join(out, 'spec.md')) && !fs.existsSync(path.join(out, 'package.json')));
  for (const line of read('release.sha256').trim().split('\n')) {
    const [sum, name] = line.split('  ');
    assert.strictEqual(createHash('sha256').update(fs.readFileSync(path.join(out, name))).digest('hex'), sum, name);
  }
  assert.strictEqual(git(out, 'status', '--porcelain').trim(), '');
  assert.strictEqual(live(), before, 'nothing is pushed');
  assert.ok(result.changed.includes('src/old.js'));
  assert.throws(() => promote(dev, 'v1', out), /already exists/);

  assert.throws(() => promote(dev, 'v0', path.join(root, 'none')), /No tag/);

  git(dev, 'switch', '-q', '-c', 'side');
  write(dev, { 'src/a.js': 'unmerged' });
  commit(dev, 'side');
  git(dev, 'tag', 'v2');
  git(dev, 'push', '-q', 'origin', 'v2');
  assert.throws(() => promote(dev, 'v2', path.join(root, 'side-out')), /not on origin\/main/);

  git(dev, 'switch', '-q', 'main');
  git(dev, 'tag', 'local-only');
  assert.throws(() => promote(dev, 'local-only', path.join(root, 'l')), /No tag local-only on origin/);
  assert.throws(() => promote(dev, 'v1~1', path.join(root, 'r')), /Not a tag name/);
  assert.throws(() => promote(dev, 'local-only', path.join(dev, 'nested')), /outside the staging checkout/);
  assert.throws(() => promote(dev, 'local-only', path.join(dev, '..prod')), /outside the staging checkout/);
  fs.symlinkSync(dev, path.join(root, 'alias'));
  assert.throws(() => promote(dev, 'local-only', path.join(root, 'alias', 'x')), /outside the staging checkout/);
  fs.symlinkSync(path.join(root, 'nowhere'), path.join(root, 'dangling'));
  assert.throws(() => promote(dev, 'local-only', path.join(root, 'dangling')), /already exists/);
  // A worktree that cannot be created leaves no branch behind.
  git(dev, 'switch', '-q', '-c', 'fix', 'v1');
  git(dev, 'switch', '-q', 'main');
  git(dev, 'push', '-q', 'origin', 'refs/tags/v1:refs/tags/again');
  assert.throws(() => promote(dev, 'again', path.join(root, 'dev.git', 'HEAD', 'x')));
  assert.strictEqual(git(dev, 'branch', '--list', 'promote/again').trim(), '');
  write(dev, { 'package.json': JSON.stringify({ scripts: { test: 'node -e "process.exit(1)"' } }) });
  commit(dev, 'broken');
  git(dev, 'tag', 'v3');
  git(dev, 'push', '-q', 'origin', 'main', 'v3');
  const broken = path.join(root, 'broken-out');
  assert.throws(() => promote(dev, 'v3', broken));
  assert.ok(!fs.existsSync(broken), 'a failing release leaves nothing behind');
  assert.strictEqual(git(dev, 'branch', '--list', 'promote/v3').trim(), '');

  git(dev, 'switch', '-q', 'main');
  write(dev, { 'package.json': JSON.stringify({ scripts: { test: 'node -e 0' } }) });
  git(dev, 'mv', 'src/a.js', 'src/b.js');
  commit(dev, 'rename');
  git(dev, 'tag', 'v4');
  git(dev, 'push', '-q', 'origin', 'main', 'v4');
  git(production.work, 'fetch', '-q', out, 'HEAD');
  git(production.work, 'reset', '-q', '--hard', 'FETCH_HEAD');
  fs.rmSync(path.join(production.work, 'vendor'), { recursive: true });
  fs.symlinkSync('..', path.join(production.work, 'vendor'));
  commit(production.work, 'linked folder');
  git(production.work, 'push', '-q', 'origin', 'main');
  const next = path.join(root, 'next');
  const renamed = promote(dev, 'v4', next);
  assert.ok(renamed.changed.includes('src/a.js') && renamed.changed.includes('src/b.js'));
  assert.ok(fs.lstatSync(path.join(next, 'vendor')).isDirectory());

  console.log('✅ Promotion script: allowlist, CNAME, manifest, refusals and no push verified.');
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
