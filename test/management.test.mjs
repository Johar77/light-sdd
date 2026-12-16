import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import { join, delimiter } from 'node:path';
import { project, root } from './project.mjs';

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
  const { path, cli, cwd } = fixture(t);
  fs.mkdirSync(path('src'));
  assert.ok(cli('sdd-new', ['update'], path('src')).includes(path('sdd/changes/update/requirements.md')));
  assert.match(cli('sdd-status', ['--project', cwd]), /当前变更：update/);
  cli('sdd-new', ['other', '--project', path('src')], cwd, 1);
  assert.ok(!fs.existsSync(path('src/sdd')));
});

test('outside Git only explicit legacy roots may plan and missing roots have no side effects', t => {
  const { cli, path, cwd } = fixture(t);
  fs.renameSync(path('.git'), path('not-git'));
  cli('sdd-new', ['example'], cwd, 1);
  assert.ok(!fs.existsSync(path('sdd')));
  fs.mkdirSync(path('sdd'));
  cli('sdd-new', ['example', '--project', cwd]);
  assert.ok(fs.existsSync(path('sdd/changes/example/requirements.md')));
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
  run(cli, ['setup']);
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
