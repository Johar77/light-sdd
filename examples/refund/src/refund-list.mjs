export function updateList(current, patch, fetchList) {
  const query = { ...current, ...patch };
  if (query.status !== current.status) query.page = 1;
  return fetchList(query);
}
