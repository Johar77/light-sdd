import assert from 'node:assert/strict';

const data = Array.from({ length: 5 }, (_, i) => ({
  id: 'R' + (i + 1), status: i === 4 ? 'approved' : 'pending',
}));

export function fetchList(query) {
  const rows = data.filter(r => r.status === query.status);
  return { query, rows: rows.slice(query.page - 1, query.page) };
}

export function assertFilter(select) {
  const current = Object.freeze({ status: 'pending', page: 4 });
  const { query, rows } = select(current, 'approved', fetchList);
  assert.equal(query.page, 1);
  assert.equal(query.status, 'approved');
  assert.deepEqual(rows, [{ id: 'R5', status: 'approved' }]);
}
