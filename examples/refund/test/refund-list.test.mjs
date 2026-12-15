import test from 'node:test';
import assert from 'node:assert/strict';
import { updateList } from '../src/refund-list.mjs';
import { assertFilter, fetchList } from './fixture.mjs';

test('RF-001 standard filter', () => {
  assertFilter((query, status, fetch) => updateList(query, { status }, fetch));
});

test('RF-002 pagination', () => {
  const current = { status: 'pending', page: 1 };
  const result = updateList(current, { page: 2 }, fetchList);
  assert.deepEqual(result.query, { status: 'pending', page: 2 });
  assert.deepEqual(result.rows, [{ id: 'R2', status: 'pending' }]);
});
