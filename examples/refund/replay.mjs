import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, cpSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const work = mkdtempSync(join(tmpdir(), 'light-sdd-refund-'));
try {
  mkdirSync(join(work, 'src'));
  cpSync(new URL('./test/', import.meta.url), join(work, 'test'), { recursive: true });
  const tests = [];
  for (const [module, entry] of [['refund-list', 'standard'], ['quick-filter', 'quick']]) {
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
