import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const fixture = path => fs.readFileSync(join(root, 'examples/refund', path), 'utf8');

export function project(t) {
  const cwd = fs.mkdtempSync(join(tmpdir(), 'light sdd test-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const path = file => join(cwd, file);
  const read = file => fs.readFileSync(path(file), 'utf8');
  const write = (file, text) => {
    fs.mkdirSync(dirname(path(file)), { recursive: true });
    fs.writeFileSync(path(file), text);
  };

  function run(exe, args, ok = true) {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT; // Run the fixture tests in a separate Node test runner.
    const result = spawnSync(exe, args, { cwd, encoding: 'utf8', env });
    if (result.error) throw result.error;
    const output = result.stdout + result.stderr;
    assert.equal(result.status, ok ? 0 : 1, args.join(' ') + '\n' + output);
    return output;
  }

  const git = (...args) => run('git', args);
  const node = (args, ok) => run(process.execPath, args, ok);
  const cli = (cmd, ok) => {
    const [id, ...args] = cmd.split(' ');
    return node([join(root, 'bin', 'sdd-' + id + '.mjs'), ...args], ok);
  };
  const commit = () => {
    git('add', '.');
    git('-c', 'user.name=Fixture', '-c', 'user.email=test@example.org',
      '-c', 'commit.gpgsign=false', 'commit', '-qm', 'fixture');
  };
  git('init', '-q', '-b', 'main');
  git('config', 'core.autocrlf', 'false');
  write('README.md', 'Fixture\n');
  commit();
  return { cwd, path, read, write, git, cli, commit, node };
}

export function plan(t, fix = false) {
  const p = project(t);
  const { write, cli, commit, read } = p;
  const name = fix ? 'refund-page-reset' : 'refund-filter';
  const module = fix ? 'quick-filter' : 'refund-list';
  const first = fix ? 'bugfix' : 'requirements';
  const spec = 'sdd/specs/refund-list/spec.md';
  const dir = 'sdd/changes/' + name;
  const doc = id => dir + '/' + id + '.md';
  const archived = 'sdd/archive/' + (fix ? '2026-12-15-' : '2026-12-10-') + name;
  const sample = id => fixture(archived + '/' + id + '.md');
  write(spec, fixture(fix ? spec : 'before/spec.md'));
  write('src/' + module + '.mjs', fixture('before/' + module + '.mjs'));
  write('test/fixture.mjs', fixture('test/fixture.mjs'));
  if (fix) {
    write('src/refund-list.mjs', fixture('src/refund-list.mjs'));
    write('test/refund-list.test.mjs', fixture('test/refund-list.test.mjs'));
  }
  commit();
  cli((fix ? 'fix ' : 'new ') + name);

  const review = id => {
    const draft = id === 'task' ? sample(id).split('## 验证记录')[0].replaceAll('[x]', '[ ]') +
      '## 验证记录\n' : sample(id);
    write(doc(id), draft);
    assert.ok(cli('status').includes(id + '.md'));
    return cli('continue');
  };
  const approve = () => {
    assert.match(review(first), /审设计/);
    assert.match(review('design'), /审任务/);
    assert.match(review('task'), /待开工/);
    assert.match(cli('status'), /下一步：sdd-apply/);
    assert.match(cli('apply'), /TDD 实现/);
  };
  const fill = () => {
    const header = read(doc('impact')).split('\n').slice(0, 7).join('\n');
    write(doc('impact'), header + '\n' + sample('impact').split('\n').slice(7).join('\n'));
  };
  return { ...p, first, name, module, dir, spec, doc, sample, review, approve, fill };
}
