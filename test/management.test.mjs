import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import { join, delimiter } from 'node:path';
import { project, root } from './project.mjs';
import { digest } from '../src/markdown.mjs';

function fixture(t) {
  const p = project(t);
  const home = p.path('fake home');
  fs.mkdirSync(home);
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  delete env.NODE_TEST_CONTEXT;
  delete env.Path;
  env.PATH = process.env.PATH.split(delimiter).filter(dir =>
    !fs.existsSync(join(dir, process.platform === 'win32' ? 'sdd-new.cmd' : 'sdd-new'))).join(delimiter);
  function run(file, args, cwd = p.cwd, status = 0) {
    const result = spawnSync(process.execPath, [file, ...args], { cwd, encoding: 'utf8', env });
    if (result.error) throw result.error;
    assert.equal(result.status, status, result.stdout + result.stderr);
    return result.stdout;
  }
  const cli = (name, ...args) => run(join(root, 'bin', name + '.mjs'), ...args);
  const manage = (...args) => cli('sdd', ...args);
  return { ...p, home, run, cli, manage };
}

test('subdirectory and explicit project share one workflow root', t => {
  const { path, cli, cwd, write, read } = fixture(t);
  fs.mkdirSync(path('src'));
  const previousDraft = '.superpowers/sdd/previous/bugfix.md';
  write(previousDraft, 'previous draft');
  assert.ok(cli('sdd-new', ['update'], path('src')).includes(path('sdd/changes/update/requirements.md')));
  assert.match(cli('sdd-status', ['--project', cwd]), /当前变更：update/);
  assert.ok(cli('sdd-fix', ['fix-flow', '--project', cwd], path('.superpowers/sdd'))
    .includes(path('sdd/changes/fix-flow/bugfix.md')));
  assert.equal(read(previousDraft), 'previous draft');
  assert.deepEqual(fs.readdirSync(path('.superpowers/sdd')), ['previous']);
  cli('sdd-new', ['other', '--project', path('src')], cwd, 1);
  assert.ok(!fs.existsSync(path('src/sdd')));
});

test('first draft outside Git creates sdd only at an explicit directory', t => {
  const { cli, path, cwd, write } = fixture(t);
  fs.renameSync(path('.git'), path('not-git'));
  write('src/input.txt', 'outside Git');
  cli('sdd-new', ['example'], cwd, 1);
  cli('sdd-new', ['example', '--project', path('src/input.txt')], cwd, 1);
  assert.match(cli('sdd-status', ['--project', cwd], path('src')), /当前没有变更/);
  assert.ok(!fs.existsSync(path('sdd')));
  cli('sdd-new', ['example', '--project', cwd], path('src'));
  assert.ok(fs.existsSync(path('sdd/changes/example/requirements.md')));
  assert.ok(fs.existsSync(path('sdd/.local/example.json')));
  assert.ok(!fs.existsSync(path('src/sdd')));
});

test('shared skills, idempotence, scoped uninstall and local changes', t => {
  const { path, manage, write, read, cwd } = fixture(t);
  const init = ['init', '--host', 'codex,claude,qoder', '--guide'];
  write('AGENTS.md', 'personal');
  manage([...init, '--dry-run']);
  assert.ok(!fs.existsSync(path('.agents')));
  manage(init);
  assert.doesNotMatch(manage(init), /写入|链接/);
  assert.equal(fs.readdirSync(path('.agents/skills')).length, 9);
  assert.match(read('.claude/skills/sdd-status/SKILL.md'), /name: sdd-status/);
  const report = JSON.parse(manage(['doctor','--json']));
  assert.equal(report.project, cwd);
  assert.equal(report.entries.filter(entry => entry.current).length, 9);
  const remove = ['uninstall', '--skills', '--scope', 'project', '--host'];
  manage([...remove, 'claude']);
  assert.ok(!fs.existsSync(path('.claude/skills/sdd-new')));
  write('.agents/skills/sdd-new/SKILL.md', 'custom');
  manage(['update', '--skills', '--scope', 'project'], cwd, 3);
  manage([...remove, 'codex,qoder'], cwd, 3);
  assert.equal(read('.agents/skills/sdd-new/SKILL.md'), 'custom');
  assert.equal(read('AGENTS.md'), 'personal');
  assert.ok(!fs.existsSync(path('sdd')));
});

test('setup and init isolate scopes and support explicit copies', t => {
  const { manage, path, cwd, read } = fixture(t);
  manage(['setup']);
  manage(['init'], cwd, 2);
  manage(['init', '--host', 'codex,claude', '--local', '--copy']);
  assert.equal(fs.lstatSync(path('.claude/skills/sdd-new')).isSymbolicLink(), false);
  assert.equal(JSON.parse(manage(['doctor','--json'])).duplicates.length, 9);
  manage(['uninstall', '--skills', '--scope', 'user']);
  assert.ok(!fs.existsSync(path('fake home/.agents/skills/sdd-new')));
  assert.match(read('.agents/skills/sdd-new/SKILL.md'), /metadata:\s+version:/);
});

test('unknown files block setup without partial installation', t => {
  const { manage, path, write, read, cwd } = fixture(t);
  const file = '.agents/skills/sdd-verify/SKILL.md';
  write(file, 'personal');
  manage(['init'], cwd, 3);
  assert.equal(read(file), 'personal');
  assert.ok(!fs.existsSync(path('.agents/skills/sdd-new')));
});

test('only matching legacy files can be explicitly adopted', t => {
  const { manage, run, cwd, path } = fixture(t);
  run(join(root, 'install-skills.mjs'), ['codex']);
  manage(['init'], cwd, 3);
  manage(['init', '--adopt']);
  manage(['uninstall', '--skills', '--scope', 'project']);
  assert.ok(!fs.existsSync(path('.agents/skills/sdd-fix/SKILL.md')));
});

test('skill refresh retires unchanged old entry points and reports conflicts by scope', t => {
  const { manage, home, path, cwd, write, read } = fixture(t);
  manage(['setup']);
  manage(['init', '--local', '--host', 'codex,claude,qoder']);

  const oldName = 'sdd-debug';
  const shared = join('.agents', 'skills', oldName, 'SKILL.md');
  const legacy = '---\nname: sdd-debug\nmetadata:\n  version: "0.3.0"\ndescription: Old investigation workflow.\n---\n';
  for (const [scope, directory] of [['user', home], ['project', cwd]]) {
    write(join(scope === 'user' ? 'fake home' : '.', shared), legacy);
    const receipt = join(home, '.light-sdd', 'skills', scope + '-' + digest(directory) + '.json');
    const state = JSON.parse(fs.readFileSync(receipt, 'utf8'));
    state.files[shared] = { hash: digest(legacy), version: '0.3.0' };
    if (scope === 'project') {
      for (const vendor of ['.claude', '.qoder']) {
        const oldDir = join(vendor, 'skills', oldName);
        if (fs.lstatSync(path(join(vendor, 'skills', 'sdd-new'))).isSymbolicLink()) {
          const link = join('..', '..', '.agents', 'skills', oldName);
          fs.symlinkSync(link, path(oldDir), 'dir');
          state.files[oldDir] = { link };
        } else {
          const oldFile = join(oldDir, 'SKILL.md');
          write(oldFile, legacy);
          state.files[oldFile] = { hash: digest(legacy), version: '0.3.0' };
        }
      }
    }
    fs.writeFileSync(receipt, JSON.stringify(state));
  }

  const refresh = ['update', '--skills', '--scope', 'project'];
  const unknown = join('.agents', 'skills', 'sdd-tdd', 'SKILL.md');
  write(unknown, 'a personal workflow');
  manage([...refresh, '--dry-run'], cwd, 3);
  assert.equal(read(unknown), 'a personal workflow');
  assert.equal(read(shared), legacy);
  fs.unlinkSync(path(unknown));
  write(shared, 'locally edited');
  manage(refresh, cwd, 3);
  assert.equal(read(shared), 'locally edited');
  write(shared, legacy);
  if (fs.lstatSync(path(join('.claude', 'skills', oldName))).isSymbolicLink()) {
    manage([...refresh, '--host', 'codex'], cwd, 3);
    assert.equal(read(shared), legacy);
  }
  const before = JSON.parse(manage(['doctor', '--json']));
  assert.equal(before.entries.filter(item => item.name === oldName && item.retired).length, 2);
  manage(refresh);
  for (const vendor of ['.agents', '.claude', '.qoder'])
    assert.equal(fs.existsSync(path(join(vendor, 'skills', oldName))), false);
  assert.equal(read(join('fake home', shared)), legacy);
  assert.doesNotMatch(manage(refresh), /移除|写入|链接/);
  manage(['update', '--skills', '--scope', 'user']);
  assert.equal(fs.existsSync(join(home, shared)), false);
});

test('skill root cannot escape the project through a directory link', t => {
  const { manage, cwd, path, home } = fixture(t);
  fs.symlinkSync(home, path('.agents'), process.platform === 'win32' ? 'junction' : 'dir');
  manage(['init'], cwd, 2);
  assert.ok(!fs.existsSync(join(home, 'skills')));
});

test('an independent prefix can install, update, reject bad packages and uninstall offline', t => {
  const { run, path, home, cwd, read, write } = fixture(t);
  const prefix = path('安装 prefix');
  const dir = join(prefix, process.platform === 'win32' ? '' : 'lib', 'node_modules/light-sdd');
  const cli = join(dir, 'bin/sdd.mjs');
  const installer = join(root, 'install.mjs');
  run(installer, ['--prefix', prefix, '--dry-run']);
  assert.ok(!fs.existsSync(prefix));
  run(installer, ['--prefix', prefix]);
  const current = run(cli, ['--version']);
  const apply = join(dir, 'bin/sdd-apply.mjs');
  assert.match(run(apply, ['--help']), /sdd-apply.*--project/);
  run(cli, ['setup']);
  const noGuide = path('package without TDD guide');
  fs.cpSync(dir, noGuide, { recursive: true });
  fs.unlinkSync(join(noGuide, 'skills', 'sdd-apply', 'references', 'tdd.md'));
  run(cli, ['update', '--from', noGuide], cwd, 1);
  assert.equal(run(cli, ['--version']), current);
  run(cli, ['update', '--from', home], cwd, 1);
  assert.equal(run(cli, ['--version']), current);
  fs.appendFileSync(join(dir, 'src/cli.mjs'), '\n// local build\n');
  assert.notEqual(run(cli, ['--version']), current);
  run(cli, ['update', '--from', root]);
  assert.equal(run(cli, ['--version']), current);
  // Fail only after the staged package has been promoted to the real prefix.
  const candidate = path('faulty release');
  fs.cpSync(dir, candidate, { recursive: true });
  fs.appendFileSync(join(candidate, 'bin/sdd.mjs'),
    '\nif (process.argv[1].includes("安装 prefix")) throw Error("post-install failure");\n');
  run(cli, ['update', '--from', candidate], cwd, 1);
  assert.equal(run(cli, ['--version']), current);
  const records = join(home, '.light-sdd', 'installs');
  const receipt = fs.readdirSync(records).find(file => file.endsWith('.json'));
  assert.equal(JSON.parse(fs.readFileSync(join(records, receipt), 'utf8')).status, 'restored');
  write('sdd/specs/keep.md', 'data');
  run(cli, ['uninstall', '--dry-run']);
  run(cli, ['uninstall']);
  assert.equal(read('sdd/specs/keep.md'), 'data');
  assert.ok(fs.existsSync(join(home, '.agents/skills/sdd-new/SKILL.md')));
  assert.ok(!fs.existsSync(cli));
});

test('source installer upgrades a prefix whose previous package had no apply command', t => {
  const { run, path, cwd } = fixture(t);
  const prefix = path('legacy prefix');
  const windows = process.platform === 'win32';
  const dir = join(prefix, windows ? '' : 'lib', 'node_modules/light-sdd');
  const installer = join(root, 'install.mjs');
  const manifest = join(dir, 'package.json');
  run(installer, ['--prefix', prefix]);
  const faulty = path('faulty upgrade');
  fs.cpSync(dir, faulty, { recursive: true });
  fs.copyFileSync(installer, join(faulty, 'install.mjs'));
  fs.appendFileSync(join(faulty, 'bin/sdd-apply.mjs'),
    '\nif (process.argv[1].includes("legacy prefix")) process.exitCode = 1;\n');
  const previous = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  delete previous.bin['sdd-apply'];
  fs.writeFileSync(manifest, JSON.stringify(previous));
  fs.unlinkSync(join(dir, 'bin', 'sdd-apply.mjs'));
  for (const suffix of windows ? ['', '.cmd', '.ps1'] : [''])
    fs.unlinkSync(join(prefix, windows ? '' : 'bin', 'sdd-apply' + suffix));
  const apply = join(prefix, windows ? 'sdd-apply.ps1' : 'bin/sdd-apply');
  run(join(faulty, 'install.mjs'), ['--prefix', prefix], cwd, 1);
  assert.deepEqual(JSON.parse(fs.readFileSync(manifest, 'utf8')).bin, previous.bin);
  assert.equal(fs.existsSync(apply), false);
  run(installer, ['--prefix', prefix]);
  const result = windows
    ? spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-File', apply, '--help'], { encoding: 'utf8' })
    : spawnSync(apply, ['--help'], { encoding: 'utf8' });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /sdd-apply.*--project/);
});
