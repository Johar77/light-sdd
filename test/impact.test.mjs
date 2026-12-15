import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readdirSync, unlinkSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { checkImpact } from '../src/impact.mjs';
import { fixture, project } from './project.mjs';

test('standalone impact includes staged, unstaged, untracked and deleted files without touching the index', t => {
  const { path, git, cli, read, write, commit } = project(t);
  write('deleted.txt', 'removed');
  commit();
  unlinkSync(path('deleted.txt'));
  write('README.md', 'edited');
  write('src/one space.js', 'one');
  git('add', 'src/one space.js');
  write('extra.txt', 'untracked');
  const index = git('diff', '--cached');
  assert.match(cli('impact'), /4 files/);
  const doc = read('sdd/impact.md');
  assert.match(doc, /deleted.txt \| Deleted/);
  assert.match(doc, /README.md \| Modified/);
  assert.match(doc, /src\/one space.js \| Added/);
  assert.match(doc, /extra.txt \| Added/);
  assert.equal(git('diff', '--cached'), index);
  assert.match(cli('impact'), /4 files/);
  assert.equal(read('sdd/impact.md'), doc);
  write('extra.txt', 'another version');
  assert.match(cli('impact'), /旧稿备份/);
  const backup = readdirSync(path('sdd/.local')).find(x => x.startsWith('impact-'));
  assert.equal(read('sdd/.local/' + backup), doc);
});

test('explicit base captures committed work, active and standalone reports are independent', t => {
  const { git, cli, write, read } = project(t);
  const first = git('rev-parse', 'HEAD').trim();
  cli('new orders');
  write('orders.js', 'one');
  git('add', 'orders.js');
  git('-c', 'user.name=Test', '-c', 'user.email=test@example.org',
    '-c', 'commit.gpgsign=false', 'commit', '-qm', 'orders');
  assert.match(cli('impact --standalone'), /0 files/);
  assert.match(cli('impact ' + first), /1 files/);
  assert.match(cli('impact'), /1 files/);
  assert.match(read('sdd/changes/orders/impact.md'), /Change: orders/);
  assert.match(read('sdd/impact.md'), /issue or feature ID/);
});

const report = fixture('sdd/archive/2026-12-10-refund-filter/impact.md');
const scan = {
  branch: 'refund-filter', base: report.match(/Baseline: (\w+)/)[1],
  snapshot: report.match(/Snapshot: (\w+)/)[1],
  files: [{ path: 'src/refund-list.mjs', kind: 'Modified' }, { path: 'test/refund-list.test.mjs', kind: 'Added' }],
};

test('require real consumers and coordination decisions on every changed surface', () => {
  checkImpact(report, scan);
  for (const surface of ['API contract', 'Table schema', 'Message format', 'Configuration']) {
    const changed = report.replace(new RegExp('^[|] ' + surface + ' .*$', 'm'),
      '| ' + surface + ' | yes | refund.status | Unknown | src/handler | Deploy reader first |');
    assert.throws(() => checkImpact(changed, scan), /消费方/);
    const traced = changed.replace('Unknown', 'billing-worker');
    checkImpact(traced, scan);
    assert.throws(() => checkImpact(traced.replace('Deploy reader first', 'N/A'), scan));
  }
});

test('missing file, wrong kind, missing dimension and unresolved high risk are rejected', () => {
  const high = report.replace('Risk: Low', 'Risk: High');
  for (const text of [report.replace('Modified', 'Added'), report.replace('src/refund-list', 'src/missing'),
    report.replace('### Callers', '### Other'), high.replace(/^Fallback: .*$/m, 'Fallback: TBD'),
    high.replace(/^Metrics: .*$/m, 'Metrics: Unknown')]) assert.throws(() => checkImpact(text, scan));
});

test('failed archive move restores prior bytes and removes a newly created spec', t => {
  const { node, path, write, read } = project(t);
  const target = 'sdd/specs/orders/spec.md';
  const original = '# Original\r\n';
  const url = pathToFileURL(join(import.meta.dirname, '../src/delivery.mjs')).href;
  const attempt = previous => node(['--input-type=module', '-e', [
    "import { archiveChange } from '" + url + "';",
    "archiveChange('sdd/changes/missing','sdd/archive/end','" + target + "'," + previous + ",'new text');",
  ].join('\n')], false);
  attempt('null');
  assert.equal(existsSync(path(target)), false);
  write(target, original);
  attempt(JSON.stringify(original));
  assert.equal(read(target), original);
});
