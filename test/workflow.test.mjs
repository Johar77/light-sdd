import test from 'node:test';
import assert from 'node:assert/strict';
import { workflow, ready, pending, scope, check, evidence } from '../src/workflow.mjs';
import { parseChange, merge } from '../src/spec.mjs';

const task = '# Example\n## Tasks\n- [ ] Write a test\n## Evidence\n';
const done = task.replace('[ ]', '[x]') + [
  'Command: npm test', 'Red: actual page 4, expected 1', 'Green: page 1',
  'Regression: kept page 2', 'Coverage: RF-001', 'Code review: checked handler', 'Verdict: PASS',
].join('\n');

test('a feature prepares design and task together once requirements are confirmed', () => {
  const nodes = workflow('new');
  assert.equal(nodes[0].confirm, true);
  assert.deepEqual(pending(nodes, {}).map(n => n.id), ['requirements']);
  assert.deepEqual(pending(nodes, { requirements: true }).map(n => n.id), ['design', 'task']);
  assert.equal(ready(nodes, { requirements: true }).id, 'design');
});

test('a bug fix prepares all three drafts at once and has no confirmation gate', () => {
  const nodes = workflow('fix');
  assert.equal(nodes[0].confirm, false);
  assert.deepEqual(pending(nodes, {}).map(n => n.id), ['bugfix', 'design', 'task']);
  assert.equal(ready(nodes, {}).id, 'bugfix');
});

test('progress and evidence are mutable, task wording is part of the approval', () => {
  assert.equal(scope('task', task), scope('task', done));
  assert.notEqual(scope('task', task), scope('task', task.replace('test', 'mock')));
  assert.deepEqual(check(workflow('new').at(-1), task), []);
  evidence(done);
  for (const bad of [task, done.replace('PASS', 'BLOCKED'), done.replace('Red:', 'Other:'),
    done + '\n- [ ] undisclosed change', done + '\nVerdict: BLOCKED']) {
    assert.throws(() => evidence(bad));
  }
});

test('sample code, missing evidence and unresolved prompts cannot satisfy review', () => {
  const node = workflow('new').at(-1);
  for (const bad of [task.replace('Write a test', '{{todo}}'), task.replace('- [ ] Write a test', '~~~\n- [ ] Write a test\n~~~'),
    task.replace('## Evidence', '## Other'), task + '## Evidence']) {
    assert.ok(check(node, bad).length);
  }
  assert.throws(() => evidence(done.replace('Command: npm test','~~~\nCommand: npm test\n~~~')));
});

test('the apply check reports a missing document and every structural gap at once', () => {
  const [, design, tasks] = workflow('new');
  assert.deepEqual(check(tasks, ''), ['缺少文档']);
  assert.deepEqual(check(design, '## Architecture\nComponents'), ['缺少文档标题', '缺少章节或正文：Data Flow',
    '缺少章节或正文：Interfaces', '缺少章节或正文：Data Models', '缺少章节或正文：Error Handling',
    '缺少章节或正文：Unit Testing Strategy']);
  assert.deepEqual(check(tasks, '# T\n## Tasks\nNo checkbox here\n## Evidence\n'),
    ['任务清单至少需要一个 Markdown 复选框']);
  assert.deepEqual(check(tasks, task + 'Command: {{exact command}}\n'), []);
});

test('the apply check rejects unfinished text in sections, tasks and rules', () => {
  const [requirements, design, tasks] = workflow('new');
  const sections = design.sections.map(key => '## ' + key + '\n' + (key === 'Architecture' ? '待确认' : 'Written')).join('\n');
  assert.deepEqual(check(design, '# D\n' + sections), ['章节内容未完成：Architecture']);
  assert.deepEqual(check(tasks, '# T\n## Tasks\n- [ ] TBD\n## Evidence\n'), ['任务内容未完成：- [ ] TBD']);
  assert.deepEqual(check(requirements, '# R\nDomain: refund\n\n## ADDED\n### RF-1 Filter\nunknown\n'),
    ['规则内容未完成：RF-1']);
});

test('the apply check keeps the bug fix rules and confirmations of the first draft', () => {
  const [bugfix] = workflow('fix');
  const draft = '# B\nDomain: refund\n\n## Reproduction and Actual Behavior\nSteps\n' +
    '## Expected Behavior\nResult\n## Preserved Behavior\nKept\n## Investigation Evidence\nEvidence\n';
  assert.deepEqual(check(bugfix, draft), ['请注明关联规则或 None']);
  assert.deepEqual(check(bugfix, draft.replace('Domain: refund', 'Domain: refund\nRelated rules: None')), []);
  assert.deepEqual(check(bugfix, draft.replace('Domain: refund', 'Domain: refund\nRelated rules: None') +
    '\n## ADDED\n### RF-9 New\nBody'), []);
});

const original = '# Refund\n\n## Requirements\n\n### RF-1 Old\nOld policy\n\n### RF-2 Keep\nUnchanged\n';
const change = s => parseChange('# Change\nDomain: refund\n\nGoal\n\n' + s, true);

test('apply three operations by stable ID, retain unrelated concurrent updates', () => {
  const delta = change('~~~\n## ADDED\n### FAKE ignored\n~~~\n## MODIFIED\n### RF-1 New\nNew text\n## ADDED\n### RF-3 Add\nMore text');
  const result = merge(delta, original, original.replace('Unchanged', 'Updated elsewhere'));
  assert.equal(result, original.replace('Old\nOld policy', 'New\nNew text').replace('Unchanged', 'Updated elsewhere') + '\n### RF-3 Add\nMore text\n');
  assert.throws(() => merge(delta, original, original.replace('Old policy', 'Conflict')));
  const remove = change('## REMOVED\n### RF-1 Old\nReason: retired');
  assert.equal(merge(remove, original, original), '# Refund\n\n## Requirements\n\n### RF-2 Keep\nUnchanged\n');
});

test('unknown operations, empty deltas, conflicting IDs and unsafe domain names fail closed', () => {
  for (const bad of ['## REMOVED\n### X Name\nMissing reason', '## ADDED\n### X X\nOne\n### X X\nTwo',
    '## MODIFIED\n## ADDED\n### A A\nText', '## RENAMED\n### X X\nText']) assert.throws(() => change(bad));
  assert.throws(() => parseChange('# Fix\nDomain: ../outside', false));
  assert.throws(() => merge(change('## ADDED\n### RF-2 Dupe\nMore'), original, original));
  assert.throws(() => merge(change('## MODIFIED\n### ZZ Missing\nMore'), original, original));
});

test('a Windows baseline keeps its BOM, line endings and Markdown line breaks', () => {
  const current = '\uFEFF' + original.replace('Unchanged', 'Unchanged  ').replaceAll('\n', '\r\n');
  const delta = change('## ADDED\n### RF-3 Extra\nNew text');
  assert.equal(merge(delta, current, current), current + '\r\n### RF-3 Extra\r\nNew text\r\n');
});
