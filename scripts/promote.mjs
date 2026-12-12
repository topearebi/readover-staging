#!/usr/bin/env node
// Turn a tagged staging release into a local production commit. It never pushes.
//
//   node scripts/promote.mjs <tag> --out <new folder>
//
// Run from the staging checkout, which has `origin` (staging) and `production` remotes.
// Only the allowlist below is copied. Files are deleted only inside the listed folders.
// Everything else in production (CNAME, .gitignore, README.md) is left alone.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const FILES = ['index.html', '404.html', 'sw.js', 'manifest.json', '.nojekyll'];
const DIRS = ['src/', 'vendor/', 'icons/'];
const MANIFEST = 'release.sha256';
const listed = (f) => FILES.includes(f) || DIRS.some((d) => f.startsWith(d));
const sha256 = (data) => createHash('sha256').update(data).digest('hex');

// Git exports GIT_DIR, GIT_INDEX_FILE, `-c` settings and more to hooks. Left set, every command below (and
// in the release's tests) would act on the caller's repository whatever folder it runs in. Keep only SSH's.
for (const name of Object.keys(process.env)) {
  if (name.startsWith('GIT_') && !['GIT_SSH', 'GIT_SSH_COMMAND', 'GIT_ASKPASS'].includes(name)) delete process.env[name];
}
// Hooks are off: the production tree has none of the files staging's hooks expect.
const NO_HOOKS = ['-c', 'core.hooksPath=/dev/null'];
const git = (cwd, ...args) => execFileSync('git', [...NO_HOOKS, ...args], { cwd, encoding: 'utf8', maxBuffer: 64 << 20 });
const blob = (cwd, id) => execFileSync('git', ['cat-file', 'blob', id], { cwd, maxBuffer: 64 << 20 });
const succeeds = (cwd, ...args) => {
  try {
    execFileSync('git', [...NO_HOOKS, ...args], { cwd, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};

/** path -> blob id for every allowlisted file in a commit. */
function release(repo, commit) {
  const files = new Map();
  for (const line of git(repo, 'ls-tree', '-r', '-z', '--full-tree', commit).split('\0').filter(Boolean)) {
    const [meta, name] = line.split('\t');
    const [mode, type, id] = meta.split(' ');
    if (DIRS.includes(`${name}/`)) throw new Error(`${name} is not a folder; refusing`);
    if (!listed(name)) continue;
    if (type !== 'blob' || mode === '120000') throw new Error(`${name} is a link or submodule; refusing`);
    files.set(name, id);
  }
  const missing = FILES.filter((f) => !files.has(f));
  if (missing.length) throw new Error(`The release is missing ${missing.join(', ')}`);
  return files;
}

/** Run the release's own tests on a clean export of exactly the tagged commit. */
function test(repo, commit) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'readover-release-'));
  try {
    const tar = path.join(tmp, 'release.tar');
    const tree = path.join(tmp, 'tree');
    fs.mkdirSync(tree);
    git(repo, 'archive', '-o', tar, commit);
    execFileSync('tar', ['-xf', tar, '-C', tree]);
    const env = { ...process.env, NODE_ENV: 'test' };
    const run = (...args) => execFileSync('npm', args, { cwd: tree, env, stdio: 'inherit' });
    const pkg = JSON.parse(fs.readFileSync(path.join(tree, 'package.json'), 'utf8'));
    if (fs.existsSync(path.join(tree, 'package-lock.json'))) {
      run('ci', '--include=dev', '--ignore-scripts', '--no-audit', '--no-fund');
    } else if (pkg.dependencies || pkg.devDependencies) {
      throw new Error('The release has dependencies but no package-lock.json');
    }
    run('test');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/** The path with links resolved, for as much of it as exists. */
function real(p) {
  if (fs.existsSync(p)) return fs.realpathSync(p);
  return path.join(real(path.dirname(p)), path.basename(p));
}

export function promote(repo, tag, out) {
  repo = fs.realpathSync(repo);
  out = path.resolve(out);
  if (!succeeds(repo, 'check-ref-format', `refs/tags/${tag}`)) throw new Error(`Not a tag name: ${tag}`);
  const inside = path.relative(repo, real(out));
  if (inside !== '..' && !inside.startsWith(`..${path.sep}`) && !path.isAbsolute(inside)) throw new Error('--out must be outside the staging checkout');
  if (fs.lstatSync(out, { throwIfNoEntry: false })) throw new Error(`${out} already exists`);
  const branch = `promote/${tag}`;
  if (succeeds(repo, 'rev-parse', '-q', '--verify', `refs/heads/${branch}`)) throw new Error(`Branch ${branch} already exists`);

  git(repo, 'fetch', '-q', '--no-tags', 'origin', '+refs/heads/main:refs/remotes/origin/main');
  git(repo, 'fetch', '-q', '--no-tags', 'production', '+refs/heads/main:refs/remotes/production/main');
  // The tag as it is on staging now, not whatever this checkout remembers.
  if (!succeeds(repo, 'fetch', '-q', '--no-tags', 'origin', `refs/tags/${tag}`)) throw new Error(`No tag ${tag} on origin`);
  const commit = git(repo, 'rev-parse', 'FETCH_HEAD^{commit}').trim();
  if (!succeeds(repo, 'merge-base', '--is-ancestor', commit, 'refs/remotes/origin/main')) {
    throw new Error(`${tag} is not on origin/main`);
  }

  const files = release(repo, commit);
  test(repo, commit);

  let worktree = false;
  let branched = false;
  const attempt = (...args) => {
    if (!succeeds(repo, ...args)) console.error(`Cleanup failed: git ${args.join(' ')}`);
  };
  const discard = () => {
    if (worktree) attempt('worktree', 'remove', '--force', '--force', out);
    if (branched) attempt('branch', '-q', '-D', branch);
  };
  try {
    git(repo, 'worktree', 'add', '-q', '--detach', out, 'refs/remotes/production/main');
    worktree = true;
    git(out, 'switch', '-q', '-c', branch);
    branched = true;
    const stale = git(out, 'ls-files', '-z').split('\0')
      .filter((f) => DIRS.some((d) => f.startsWith(d) || `${f}/` === d) && !files.has(f));
    const remove = (f) => fs.rmSync(path.join(out, f), { recursive: true, force: true });
    stale.forEach(remove);
    for (const [name, id] of files) {
      const target = path.join(out, name);
      remove(name);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, blob(repo, id));
    }
    const names = [...files.keys()].sort();
    remove(MANIFEST);
    fs.writeFileSync(path.join(out, MANIFEST),
      names.map((f) => `${sha256(blob(repo, files.get(f)))}  ${f}\n`).join(''));
    execFileSync('git', ['--literal-pathspecs', 'add', '-f', '-A', '--pathspec-from-file=-', '--pathspec-file-nul'],
      { cwd: out, input: [...names, ...stale, MANIFEST].join('\0') });

    // What will be committed must be exactly the release.
    const staged = new Map(git(out, 'ls-files', '-s', '-z').split('\0').filter(Boolean)
      .map((line) => [line.split('\t')[1], line.split(' ')[1]]));
    for (const [name, id] of files) {
      if (staged.get(name) !== id) throw new Error(`${name} differs from the tagged file`);
    }
    const changed = git(out, 'diff', '--cached', '--no-renames', '--name-only', '-z').split('\0').filter(Boolean);
    const outside = changed.filter((f) => f !== MANIFEST && !listed(f) && !DIRS.includes(`${f}/`));
    if (outside.length) throw new Error(`Would change files outside the allowlist: ${outside.join(', ')}`);
    if (!changed.length) {
      discard();
      return { changed: [], commit };
    }
    git(out, 'commit', '--no-gpg-sign', '-q', '-m', `Release ${tag}`, '-m', `From staging commit ${commit}.`);
    return { changed, commit, out, branch };
  } catch (err) {
    discard();
    throw err;
  }
}

if (process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) {
  const [tag, flag, out, ...extra] = process.argv.slice(2);
  if (!tag || flag !== '--out' || !out || extra.length) {
    console.error('Usage: node scripts/promote.mjs <tag> --out <new folder>');
    process.exit(2);
  }
  try {
    const repo = git(process.cwd(), 'rev-parse', '--show-toplevel').trim();
    const result = promote(repo, tag, out);
    if (!result.changed.length) {
      console.log(`Production already matches ${tag}; nothing to commit.`);
    } else {
      console.log(git(result.out, 'show', '--stat', '--format=%h %s', 'HEAD'));
      console.log(`Nothing has been pushed. Review ${result.out}, then:\n  git -C ${result.out} push production HEAD:main`);
    }
  } catch (err) {
    console.error(`Promotion stopped: ${err.message}`);
    process.exit(1);
  }
}
