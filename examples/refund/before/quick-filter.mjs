// The shortcut bypasses the pagination rule.
export function quickFilter(current, status, fetchList) {
  return fetchList({ ...current, status });
}
