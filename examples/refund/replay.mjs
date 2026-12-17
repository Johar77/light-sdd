import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, cpSync, copyFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const work = mkdtempSync(join(tmpdir(), 'light-sdd-refund-'));
const run = (exe, args) => {
  const result = spawnSync(exe, args, { cwd: work, encoding: 'utf8' });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stdout + result.stderr);
  return result.stdout;
};
const sdd = (cmd, ...args) => run(process.execPath, [
  fileURLToPath(new URL('../../bin/sdd-' + cmd + '.mjs', import.meta.url)), ...args
]);

try {
  run('git', ['init', '-q']);
  run('git', ['-c', 'user.name=Light SDD Demo', '-c', 'user.email=demo@example.org',
    'commit', '--allow-empty', '--no-gpg-sign', '-qm', 'demo baseline']);
  mkdirSync(join(work, 'src'));
  cpSync(new URL('./test/', import.meta.url), join(work, 'test'), { recursive: true });
  const tests = [];
  const changes = [
    { module: 'refund-list', entry: 'standard', name: 'refund-filter', date: '2026-12-10', start: 'new', first: 'requirements' },
    { module: 'quick-filter', entry: 'quick', name: 'refund-page-reset', date: '2026-12-15', start: 'fix', first: 'bugfix' }
  ];
  for (const { module, entry, name, date, start, first } of changes) {
    sdd(start, name);
    const draft = id => {
      const source = new URL('./sdd/archive/' + date + '-' + name + '/' + id + '.md', import.meta.url);
      const text = readFileSync(source, 'utf8');
      return id === 'task' ? text.split('## 验证记录')[0].replaceAll('[x]', '[ ]') + '## 验证记录\n' : text;
    };
    const write = id => writeFileSync(join(work, 'sdd', 'changes', name, id + '.md'), draft(id));
    write(first);
    if (start === 'new') {
      sdd('status');
      assert.match(sdd('continue'), /当前阶段：审设计与任务/);
    }
    write('design');
    write('task');
    sdd('status');
    assert.match(sdd('apply'), /当前阶段：TDD 实现/);
    tests.push('test/' + module + '.test.mjs');
    for (const [folder, red] of [['before', true], ['src', false]]) {
      const file = module + '.mjs';
      copyFileSync(new URL('./' + folder + '/' + file, import.meta.url), join(work, 'src', file));
      const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...tests],
        { cwd: work, encoding: 'utf8' });
      const log = result.stdout + result.stderr;
      assert.equal(result.status, Number(red), log);
      assert.match(log, new RegExp('# pass ' + (tests.length + 1 - Number(red)) + '\\b'), log);
      if (red) {
        assert.match(log, new RegExp('not ok \\d+ - RF-001 ' + entry), log);
        assert.match(log, /4 !== 1/, log);
      }
      console.log(module, red ? 'RED (4 !== 1)' : 'GREEN', log.match(/# pass \d+/)[0]);
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
