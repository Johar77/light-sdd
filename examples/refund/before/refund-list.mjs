// Before RF-001 the list can only change pages.
export function updateList(current, patch, fetchList) {
  return fetchList({ ...current, page: patch.page ?? current.page });
}
