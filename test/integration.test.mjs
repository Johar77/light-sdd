import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { join } from 'node:path';
import { fixture, plan, project, root } from './project.mjs';

for (const fix of [false, true]) {
  test((fix ? 'Bug Fix' : 'Feature') + ': one review, real TDD, verify, impact and sync', t => {
    const { path, cli, read, write, node, prepare, fill, dir, doc, sample, name, module, spec, first } = plan(t, fix);
    assert.deepEqual(fs.readdirSync(path(dir)).sort(), fix
      ? ['bugfix.md', 'design.md', 'task.md'] : ['requirements.md']);
    prepare();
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

test('apply and status expose only unfinished work in the earliest wave, through verify', t => {
  const { cli, author, doc, sample, read, write, name } = plan(t, true);
  author('bugfix');
  author('design');
  const target = ' --change ' + name;
  const file = doc('task');
  const tasks = [
    '# Refund', '## Tasks',
    '- [ ] 1.1 Define the API', '  - Writes: types.ts', '  - Depends on: -',
    '- [ ] 2.1 Filter the list', '  - Writes: list.ts', '  - Depends on: 1.1',
    '- [ ] 2.2 Show filters', '  - Writes: ui.ts', '  - Depends on: 1.1',
    '- [ ] 3.1 Integrate', '  - Writes: test.ts', '  - Depends on: 2.1, 2.2',
    '## Task Dependency Graph', '```json', '{"waves":"auto"}', '```', '## Evidence',
  ].join('\n');
  write(file, tasks);
  assert.match(cli('status' + target), /执行批次：1\.1 → 2\.1 \+ 2\.2 → 3\.1/);
  assert.match(cli('apply' + target), /当前批次 1\/3：1\.1\n/);
  const finish = id => write(file, read(file).replace('[ ] ' + id, '[x] ' + id));
  finish('1.1');
  const parallel = cli('status' + target);
  assert.match(parallel, /当前批次 2\/3：2\.1 \+ 2\.2\n/);
  assert.doesNotMatch(parallel, /Integrate/);
  finish('2.2');
  const partial = read(file);
  assert.match(cli('apply' + target), /当前批次 2\/3：2\.1\n/);
  assert.equal(read(file), partial);
  assert.match(cli('verify' + target, false), /还有未完成的任务/);
  finish('3.1');
  assert.match(cli('status' + target, false), /跨批次/);
  assert.match(cli('apply' + target, false), /跨批次/);
  write(file, partial);
  finish('2.1');
  assert.match(cli('status' + target), /当前批次 3\/3：3\.1/);
  finish('3.1');
  write(file, read(file) + sample('task').split('## 验证记录')[1]);
  write('list.ts', 'export const filtered = true;');
  assert.match(cli('verify' + target), /已验证/);
  write(file, read(file).replace('"auto"', '[{"id":0,"tasks":["1.1"]}]'));
  assert.match(cli('status' + target), /审批已失效：task.md/);
  assert.match(cli('apply' + target, false), /遗漏/);
  assert.match(cli('sync' + target, false), /未确认 task/);
});

test('continue confirms only the requirements draft and apply needs the displayed drafts', t => {
  const { cli, read, author, dir, path } = plan(t);
  cli('status other', false);
  assert.equal(read('sdd/.local/active'), 'refund-filter');
  author('requirements');
  assert.match(cli('status'), /审首稿（需求）/);
  assert.match(cli('apply', false), /design\.md：缺少文档\ntask\.md：缺少文档/);
  assert.match(cli('continue'), /审设计与任务/);
  assert.deepEqual(fs.readdirSync(path(dir)).sort(), ['design.md', 'requirements.md', 'task.md']);
  assert.match(cli('apply', false), /存在未替换的模板占位符/);
  author('design');
  author('task');
  assert.match(cli('apply', false), /稿件未展示或版本已变化：design\.md、task\.md/);
  cli('status');
  assert.match(cli('apply'), /TDD 实现/);
  assert.match(cli('status'), /已有确认：requirements\.md、design\.md、task\.md/);
});

test('a revised draft cannot be approved until status presents its diff', t => {
  const { cli, read, write, doc, author, name } = plan(t);
  author('requirements');
  cli('status');
  write(doc('requirements'), read(doc('requirements')).replace('# ', '# Updated '));
  assert.match(cli('continue', false), /版本已变化：requirements\.md/);
  assert.match(cli('continue', false), /版本已变化/);
  assert.match(cli('status'), /\+ # Updated/);
  cli('continue');
  author('design');
  author('task');
  cli('status');
  write(doc('design'), read(doc('design')) + '\n## Extra decision\nPreserve ordering.\n');
  assert.match(cli('apply', false), /版本已变化：design\.md/);
  const ledger = JSON.parse(read('sdd/.local/' + name + '.json'));
  assert.deepEqual(Object.keys(ledger.approved), ['requirements']);
  const status = cli('status');
  assert.match(status, /新增章节 · Extra decision\n  \+ Preserve ordering\./);
  assert.doesNotMatch(status, /^## /m);
  cli('status --full', false);
  assert.match(cli('apply'), /TDD 实现/);
});

test('quick fix is one planning page and explicit targeting leaves the active change selected', t => {
  const { cli, read, write, path } = project(t);
  const dir = 'sdd/changes/quick-fix/';
  cli('fix quick-fix --quick');
  cli('new other');
  assert.deepEqual(fs.readdirSync(path(dir)), ['bugfix.md']);
  assert.match(cli('status --all'), /other（当前）\nquick-fix/);
  assert.match(cli('status --change absent', false), /找不到变更/);
  cli('impact --standalone --change quick-fix', false);
  const draft = read(dir + 'bugfix.md').replace(/\{\{([^{}]+)\}\}/g, (_, key) =>
    ({ domain: 'refund-list', 'rule IDs or None': 'RF-001', 'PASS or BLOCKED': 'PASS' })[key] ?? 'Verified behavior');
  write(dir + 'bugfix.md', draft);
  assert.match(cli('status --change quick-fix'), /快速修复/);
  assert.match(cli('apply --change quick-fix'), /任务进度：0\/1/);
  write(dir + 'bugfix.md', draft.replace('[ ]', '[x]'));
  write('refund.mjs', '// fix\n');
  assert.match(cli('verify --change quick-fix'), /sdd-sync --change quick-fix/);
  assert.equal(fs.existsSync(path(dir + 'impact.md')), false);
  cli('sync --change quick-fix', false);
  const report = fixture('sdd/archive/2026-12-15-refund-page-reset/impact.md').replaceAll('\r\n', '\n');
  const impact = report.replace(/^(Change|Branch|Baseline|Snapshot): .*$/gm, (line, key) =>
    read(dir + 'impact.md').match(new RegExp('^' + key + ': .*$', 'm'))[0])
    .replace(/^(\| .*? \| [^|]+ \| (?:Modified|Added) \| .*\|\n)+/m,
      '| root | refund.mjs | Added | Fix the refund behavior | yes |\n');
  write(dir + 'impact.md', impact.replace('Risk: Low', 'Risk: Medium'));
  assert.match(cli('sync --change quick-fix', false), /sdd-continue --standard --change quick-fix/);
  write(dir + 'impact.md', impact.replace('| API contract | no | Existing query shape | N/A | test/fixture.mjs fetchList | N/A |',
    '| API contract | yes | New query shape | Refund UI | src/refund.mjs | Deploy reader first |'));
  assert.match(cli('sync --change quick-fix', false), /四类契约均无变化/);
  write(dir + 'impact.md', impact);
  assert.match(cli('sync --change quick-fix'), /已归档/);
  assert.match(cli('status'), /当前变更：other/);
  const [archive] = fs.readdirSync(path('sdd/archive'));
  assert.deepEqual(fs.readdirSync(path('sdd/archive/' + archive)).sort(), ['bugfix.md', 'impact.md']);
});

test('promoting a quick fix preserves investigation, tasks and evidence and clears approval', t => {
  const { cli, read, write, path } = project(t);
  const dir = 'sdd/changes/small/';
  cli('fix small --quick');
  const draft = read(dir + 'bugfix.md').replace(/\{\{([^{}]+)\}\}/g, (_, key) =>
    ({ domain: 'refund', 'rule IDs or None': 'None' })[key] ?? 'Observed result');
  write(dir + 'bugfix.md', draft);
  cli('status');
  cli('apply');
  fs.mkdirSync(path('sdd/templates/design.md'), { recursive: true });
  cli('continue --standard --change small', false);
  assert.match(cli('status'), /正在转入标准修复/);
  assert.match(cli('apply', false), /转换尚未完成/);
  fs.rmdirSync(path('sdd/templates/design.md'));
  assert.match(cli('continue --standard --change small'), /已转入标准修复/);
  assert.match(read(dir + 'bugfix.md'), /## Root Cause Validation\nObserved result/);
  assert.doesNotMatch(read(dir + 'bugfix.md'), /## Tasks/);
  assert.match(read(dir + 'task.md'), /## Tasks\n- \[ \] Observed result[\s\S]+## Evidence/);
  assert.match(read(dir + 'design.md'), /## Root Cause Validation/);
  assert.match(cli('status'), /已有确认：无/);
});

test('apply reports every incomplete document problem in one run and approves nothing', t => {
  const { cli, doc, write, author } = plan(t);
  author('requirements');
  cli('status');
  cli('continue');
  write(doc('design'), '# D\n## Architecture\n待确认\n');
  write(doc('task'), '# T\n## Tasks\n- [ ] TBD\n## Evidence\n');
  const output = cli('apply', false);
  assert.match(output, /章节内容未完成：Architecture/);
  assert.match(output, /缺少章节或正文：Data Flow/);
  assert.match(output, /任务内容未完成：- \[ \] TBD/);
  assert.match(cli('status'), /已有确认：requirements\.md/);
});

test('apply requires an active change and supports an explicit project', t => {
  const { cwd, cli, node } = project(t);
  assert.match(cli('apply', false), /当前没有变更/);
  assert.match(node([join(root, 'bin/sdd-apply.mjs'), '--project', cwd], false), /当前没有变更/);
});

test('legacy ledgers keep the old permission only while every draft stays valid', t => {
  const { cli, doc, path, read, write, sample, name, prepare } = plan(t);
  const ledger = 'sdd/.local/' + name + '.json';
  const emulateLegacy = () => {
    const state = JSON.parse(read(ledger));
    delete state.application;
    write(ledger, JSON.stringify(state));
  };
  prepare();
  emulateLegacy();
  assert.match(cli('status'), /TDD 实现/);
  write('src/implemented.mjs', 'export const implemented = true;\n');
  write(doc('task'), sample('task'));
  assert.match(cli('verify'), /已验证/);
  emulateLegacy();
  assert.match(cli('status'), /当前阶段：已验证/);
  emulateLegacy();
  write(doc('task'), read(doc('task')).replace(/(^- \[x\] .+)/m, '$1 revised'));
  assert.match(cli('status'), /审任务/);
  assert.match(cli('apply'), /TDD 完成，待验证/);
  fs.unlinkSync(path(doc('design')));
  assert.match(cli('apply', false), /design\.md：缺少文档/);
  assert.match(cli('status'), /已有确认：requirements\.md/);
});

test('revising a draft invalidates its approval and the authorization, keeps content and evidence', t => {
  const { cli, doc, sample, read, write, prepare } = plan(t, true);
  prepare();
  write(doc('task'), sample('task'));
  write(doc('design'), sample('design') + '\nRevised design');
  assert.match(cli('status'), /已有确认：bugfix\.md\n当前阶段：审设计与任务/);
  assert.match(cli('apply'), /TDD 完成，待验证/);
  assert.equal(read(doc('task')), sample('task'));
  write(doc('bugfix'), sample('bugfix') + '\nMore evidence');
  assert.match(cli('status'), /已有确认：无/);
  assert.match(cli('apply'), /TDD 完成，待验证/);
});

test('template failure is resumable and project override takes precedence', t => {
  const { cli, path, doc, write, author } = plan(t);
  author('requirements');
  cli('status');
  fs.mkdirSync(path('sdd/templates/design.md'), { recursive: true });
  cli('continue', false);
  assert.match(cli('status'), /待生成 design\.md、task\.md/);
  fs.rmdirSync(path('sdd/templates/design.md'));
  write('sdd/templates/design.md', '# Project design\n');
  assert.match(cli('continue'), /审设计与任务/);
  assert.equal(fs.readFileSync(path(doc('design')), 'utf8'), '# Project design\n');
  assert.match(cli('apply', false), /缺少章节或正文：Architecture/);
});

test('failed or mutating checks, BLOCKED review and changes after verification block archive', t => {
  const { cli, prepare, read, write, sample, doc, spec } = plan(t);
  const before = read(spec);
  prepare();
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
      'sdd-apply', 'sdd-continue', 'sdd-explore', 'sdd-fix', 'sdd-impact', 'sdd-new', 'sdd-status', 'sdd-sync', 'sdd-verify'
    ]);
    assert.match(read(dir + '/skills/sdd-apply/references/tdd.md'), /failing test/);
    const dest = dir + '/skills/sdd-verify/SKILL.md';
    write(dest, 'user edit');
    node([installer, host], false);
    assert.equal(read(dest), 'user edit');
  }
});

test('English templates: apply validates and approves the generated drafts', t => {
  const { cli, read, write, node } = project(t);
  const folder = 'sdd/changes/add-filter/';
  const task = folder + 'task.md';
  cli('new add-filter');
  const fill = (name, replacements = {}) => {
    const file = folder + name + '.md';
    write(file, read(file).replace(/\{\{([^{}]+)\}\}/g, (_, key) => replacements[key] || 'example'));
    return cli('status');
  };
  assert.match(fill('requirements', { domain: 'orders', 'Rule ID': 'ORDER-1' }), /审首稿（需求）/);
  const stage = cli('continue');
  assert.doesNotMatch(stage, /Root Cause Validation/);
  assert.match(stage, /Architecture/);
  assert.doesNotMatch(stage, /^## /m);
  const template = read(task);
  assert.match(template, /^# Implementation Plan: .*\n\n## Overview\n/);
  assert.match(template, /## Tasks\n\n- \[ \] 1\. .+\n  - \[ \] 1\.1 .+\n/);
  assert.match(template, /    - _Requirements: .+_[\s\S]*## Notes\n/);
  assert.deepEqual(template.match(/^## .+$/gm), [
    '## Overview', '## Tasks', '## Notes', '## Task Dependency Graph', '## Evidence',
  ]);
  const graph = template.split('## Task Dependency Graph\n')[1].split('## Evidence\n')[0].trim();
  const batches = JSON.parse(graph.match(/^```json\n([\s\S]+)\n```$/)[1]).waves;
  assert.deepEqual(batches, [
    { id: 0, tasks: ['1.1'] },
    { id: 1, tasks: ['2.1', '2.2'] },
    { id: 2, tasks: ['3.1'] },
  ]);
  const evidence = template.split('## Evidence\n')[1].trim();
  const paragraphs = evidence.split('\n\n');
  assert.equal(paragraphs.length, 7, 'each Evidence field has its own Markdown paragraph');
  const fields = paragraphs.map(paragraph => paragraph.split(':')[0]);
  assert.equal(fields[0], 'Verdict');
  assert.deepEqual(fields.sort(), ['Code review', 'Command', 'Coverage', 'Green', 'Red', 'Regression', 'Verdict']);
  fill('design');
  assert.match(fill('task'), /执行批次：1\.1 → 2\.1 \+ 2\.2 → 3\.1/);
  assert.match(cli('apply'), /任务进度：0\/4/);
  const firstDone = read(task).replace('[ ] 1.', '[x] 1.').replace('[ ] 1.1', '[x] 1.1');
  write(task, firstDone);
  assert.match(cli('status'), /任务进度：1\/4\n当前批次 2\/3：2\.1 \+ 2\.2/);
  write(task, firstDone.replace('[ ] 2.2', '[x] 2.2'));
  assert.match(cli('apply'), /任务进度：2\/4\n当前批次 2\/3：2\.1\n/);
  write('orders.js', 'export const filter = true;');
  node(['--check', 'orders.js']);
  const commands = ['Command: Syntax check passed.', '', '- `node --check orders.js` from the project root, exit 0.'];
  write(task, read(task).replaceAll('[ ]', '[x]')
    .replace('Verdict: example', 'Verdict: PASS')
    .replace('Command: example', commands.join('\n')));
  assert.match(cli('verify'), /已验证/);
  const finished = read(task);
  write(task, finished.replace('"2.1", "2.2"', '"2.2", "2.1"'));
  assert.match(cli('status'), /审批已失效：task.md[\s\S]*修改章节 · Task Dependency Graph/);
  assert.match(cli('apply'), /TDD 完成/);
  write(task, read(task).replace('Write a failing test', 'Cover another requirement'));
  assert.match(cli('status'), /当前阶段：审任务/);
  assert.match(cli('sync', false), /未确认 task/);
});

test('an existing archive is never replaced and a bug-specific design includes cause validation', t => {
  const { cli, doc, write, read, sample, prepare, fill, name, spec, created } = plan(t, true);
  assert.match(created, /Root Cause Validation/);
  prepare();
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
