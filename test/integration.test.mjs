import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { join } from 'node:path';
import { fixture, plan, project, root } from './project.mjs';

for (const fix of [false, true]) {
  test((fix ? 'Bug Fix' : 'Feature') + ': three reviews, real TDD, verify, impact and sync', t => {
    const { path, cli, read, write, node, approve, fill, dir, doc, sample, name, module, spec, first } = plan(t, fix);
    assert.deepEqual(fs.readdirSync(path(dir)), [first + '.md']);
    approve();
    const source = 'src/' + module + '.mjs';
    const testFile = 'test/' + module + '.test.mjs';
    write(testFile, fixture(testFile));
    const suite = ['--test', '--test-reporter=tap', testFile];
    if (fix) suite.push('test/refund-list.test.mjs');
    assert.match(node(suite, false), /4 !== 1/);
    write(doc('task'), read(doc('task')).replace('[ ]', '[x]'));
    const status = cli('status');
    assert.match(status, /任务进度：1\/3/);
    assert.equal(status.match(/^- \[ \]/gm).length, 2);
    assert.doesNotMatch(status, /sdd-verify/);
    const progress = read(doc('task'));
    assert.match(cli('apply'), /任务进度：1\/3/);
    assert.equal(read(doc('task')), progress);
    write(source, fixture(source));
    assert.match(node(suite), fix ? /# pass 3/ : /# pass 2/);
    write(doc('task'), sample('task'));
    assert.match(cli('apply'), /TDD 完成，待验证/);
    assert.match(cli('sync', false), /sdd-verify/);
    assert.match(cli('verify'), /已验证/);
    assert.match(cli('status'), /下一步：sdd-sync/);
    if (fix) assert.match(cli('impact'), /DRAFT/);
    else assert.match(cli('sync', false), /impact.md/);
    assert.match(read(doc('impact')), /2\. File inventory/);
    fill();
    assert.match(cli('sync'), /已归档/);
    assert.equal(read(spec), fixture(spec));
    assert.equal(fs.existsSync(path(dir)), false);
    const [folder] = fs.readdirSync(path('sdd/archive'));
    assert.ok(folder.endsWith(name));
    assert.deepEqual(fs.readdirSync(path('sdd/archive/' + folder)).sort(),
      [first + '.md', 'design.md', 'impact.md', 'task.md'].sort());
    assert.match(cli('status'), /没有变更/);
  });
}

test('status has no selector and cannot approve a draft or pre-created downstream file', t => {
  const { cli, doc, sample, write, read } = plan(t);
  cli('status other', false);
  assert.equal(read('sdd/.local/active'), 'refund-filter');
  cli('continue', false);
  write(doc('design'), sample('design'));
  write(doc('task'), sample('task'));
  write(doc('requirements'), sample('requirements'));
  assert.match(cli('continue', false), /版本已变化/);
  assert.match(cli('status'), /已有确认：无/);
  assert.match(cli('verify', false), /requirements/);
  assert.match(cli('apply', false), /未确认 requirements\.md/);
  cli('continue');
  assert.match(cli('verify', false), /design/);
  assert.match(cli('apply', false), /未确认 design\.md/);
  cli('continue');
  assert.match(cli('verify', false), /task/);
  assert.match(cli('apply', false), /未确认 task\.md/);
});

test('apply requires an active change and supports an explicit project', t => {
  const { cwd, cli, node } = project(t);
  assert.match(cli('apply', false), /当前没有变更/);
  assert.match(node([join(root, 'bin/sdd-apply.mjs'), '--project', cwd], false), /当前没有变更/);
});

test('legacy approvals preserve the old permission only when all three are valid', t => {
  const { cli, doc, sample, path, read, write, review, name, first } = plan(t);
  const ledger = 'sdd/.local/' + name + '.json';
  const emulateLegacy = () => {
    const state = JSON.parse(read(ledger));
    delete state.application;
    write(ledger, JSON.stringify(state));
  };
  review(first);
  review('design');
  emulateLegacy();
  assert.match(cli('status'), /审任务/);
  assert.match(review('task'), /待开工/);
  emulateLegacy();
  assert.match(cli('status'), /TDD 实现/);
  write('src/implemented.mjs', 'export const implemented = true;\n');
  write(doc('task'), sample('task'));
  assert.match(cli('verify'), /已验证/);
  emulateLegacy();
  assert.match(cli('status'), /当前阶段：已验证/);
  emulateLegacy();
  write(doc('task'), read(doc('task')).replace(/(^- \[x\] .+)/m, '$1 revised'));
  assert.match(cli('apply', false), /未确认 task\.md/);
  cli('status');
  assert.match(cli('continue'), /待开工/);
  cli('apply');
  fs.unlinkSync(path(doc('design')));
  assert.match(cli('apply', false), /未确认 design\.md/);
  assert.match(cli('status'), /已有确认：requirements\.md/);
});

test('revising a design invalidates only it and tasks, keeps evidence and never overwrites drafts', t => {
  const { approve, cli, doc, sample, read, write } = plan(t, true);
  approve();
  write(doc('task'), sample('task'));
  write(doc('design'), sample('design') + '\nRevised design');
  const status = cli('status');
  assert.match(status, /已有确认：bugfix.md\n当前阶段：审设计/);
  assert.match(cli('continue'), /红灯/);
  assert.equal(read(doc('task')), sample('task'));
  assert.match(cli('continue'), /待开工/);
  assert.match(cli('apply'), /TDD 完成，待验证/);
  write(doc('bugfix'), sample('bugfix') + '\nMore evidence');
  assert.match(cli('status'), /已有确认：无/);
  assert.match(cli('apply', false), /未确认 bugfix\.md/);
});

test('template failure is resumable and project override takes precedence', t => {
  const { cli, path, doc, sample, write } = plan(t);
  write(doc('requirements'), sample('requirements'));
  cli('status');
  fs.mkdirSync(path('sdd/templates/design.md'), { recursive: true });
  cli('continue', false);
  assert.match(cli('status'), /待生成 design/);
  fs.rmdirSync(path('sdd/templates/design.md'));
  write('sdd/templates/design.md', '# Project design\n');
  assert.match(cli('continue'), /Project design/);
  assert.match(cli('continue', false), /Architecture/);
});

test('failed or mutating checks, BLOCKED review and changes after verification block archive', t => {
  const { cli, approve, read, write, sample, doc, spec } = plan(t);
  const before = read(spec);
  approve();
  write(doc('task'), sample('task').replace('PASS', 'BLOCKED'));
  assert.match(cli('verify', false), /未通过/);
  write(doc('task'), sample('task'));
  write('sdd/check.mjs', 'process.exit(2)');
  assert.match(cli('verify', false), /检查失败/);
  write('sdd/check.mjs', "import fs from 'node:fs'; fs.writeFileSync('mutated.txt','unexpected');");
  assert.match(cli('verify', false), /检查期间/);
  write('sdd/check.mjs', 'process.exit(0)');
  cli('verify');
  write('mutated.txt', 'changed');
  assert.match(cli('sync', false), /sdd-verify/);
  cli('verify');
  write(doc('task'), sample('task') + '\nNew finding');
  assert.match(cli('sync', false), /sdd-verify/);
  assert.equal(read(spec), before);
});

test('host installation exposes only public skills with bundled TDD instructions', t => {
  const { node, read, path, write } = project(t);
  const installer = join(root, 'install-skills.mjs');
  for (const [host, dir] of [['codex', '.agents'], ['claude', '.claude'], ['qoder', '.qoder']]) {
    node([installer, host]);
    assert.deepEqual(fs.readdirSync(path(dir + '/skills')).sort(), [
      'sdd-apply', 'sdd-continue', 'sdd-fix', 'sdd-impact', 'sdd-new', 'sdd-status', 'sdd-sync', 'sdd-verify'
    ]);
    assert.match(read(dir + '/skills/sdd-apply/references/tdd.md'), /failing test/);
    const dest = dir + '/skills/sdd-verify/SKILL.md';
    write(dest, 'user edit');
    node([installer, host], false);
    assert.equal(read(dest), 'user edit');
  }
});

test('English templates: third approval waits for explicit apply', t => {
  const { cli, read, write } = project(t);
  const folder = 'sdd/changes/add-filter/';
  cli('new add-filter');
  const fill = (name, replacements = {}) => {
    const file = folder + name + '.md';
    write(file, read(file).replace(/\{\{([^{}]+)\}\}/g, (_, key) => replacements[key] || 'example'));
    cli('status');
    return cli('continue');
  };
  const design = fill('requirements', { domain: 'orders', 'Rule ID': 'ORDER-1' });
  assert.doesNotMatch(design, /Root Cause Validation/);
  assert.match(design, /## Architecture/);
  assert.match(fill('design'), /## Evidence/);
  assert.match(fill('task'), /当前阶段：待开工/);
  assert.match(cli('continue'), /下一步：sdd-apply/);
  const task = folder + 'task.md';
  write(task, read(task).replaceAll('[ ]', '[x]').replace('Verdict: example', 'Verdict: PASS'));
  write('orders.js', 'export const filter = true;');
  assert.match(cli('verify', false), /sdd-apply/);
  assert.match(cli('sync', false), /sdd-apply/);
  assert.match(cli('apply'), /TDD 完成，待验证/);
  assert.match(cli('verify'), /已验证/);
  write(task, read(task).replace('Write a failing test', 'Cover another requirement'));
  assert.match(cli('status'), /当前阶段：审任务/);
  assert.match(cli('sync', false), /未确认 task/);
});

test('an existing archive is never replaced and a bug-specific design includes cause validation', t => {
  const { review, cli, doc, write, read, sample, fill, name, spec } = plan(t, true);
  assert.match(review('bugfix'), /Root Cause Validation/);
  review('design');
  review('task');
  cli('apply');
  write(doc('task'), sample('task'));
  write('src/quick-filter.mjs', fixture('src/quick-filter.mjs'));
  write('test/quick-filter.test.mjs', fixture('test/quick-filter.test.mjs'));
  const archive = 'sdd/archive/' + new Date().toLocaleDateString('sv-SE') + '-' + name + '/task.md';
  write(archive, 'older work');
  cli('verify');
  cli('impact');
  fill();
  assert.match(cli('sync', false), /归档已存在/);
  assert.equal(read(archive), 'older work');
  assert.equal(read(doc('task')), sample('task'));
  assert.equal(read(spec), fixture(spec));
});
