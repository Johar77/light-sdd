import { updateList } from './refund-list.mjs';

export function quickFilter(current, status, fetchList) {
  return updateList(current, { status }, fetchList);
}
