import test from 'node:test';
import assert from 'node:assert/strict';
import { workflow, ready, scope, validate, evidence } from '../src/workflow.mjs';
import { parseChange, merge } from '../src/spec.mjs';

const task = '# Example\n## Tasks\n- [ ] Write a test\n## Evidence\n';
const done = task.replace('[ ]', '[x]') + [
  'Command: npm test', 'Red: actual page 4, expected 1', 'Green: page 1',
  'Regression: kept page 2', 'Coverage: RF-001', 'Code review: checked handler', 'Verdict: PASS',
].join('\n');

test('Feature and fix share the same ordered design and task gates', () => {
  for (const kind of ['new', 'fix']) {
    const nodes = workflow(kind);
    const first = kind === 'fix' ? 'bugfix' : 'requirements';
    assert.equal(ready(nodes, {}).id, first);
    assert.equal(ready(nodes, { [first]: true }).id, 'design');
    assert.equal(ready(nodes, { [first]: true, design: true }).id, 'task');
  }
});

test('progress and evidence are mutable, task wording is part of the approval', () => {
  assert.equal(scope('task', task), scope('task', done));
  assert.notEqual(scope('task', task), scope('task', task.replace('test', 'mock')));
  validate(workflow('new').at(-1), task);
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
    assert.throws(() => validate(node, bad));
  }
  assert.throws(() => evidence(done.replace('Command: npm test','~~~\nCommand: npm test\n~~~')));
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
