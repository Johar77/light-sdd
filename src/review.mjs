import { visible } from './markdown.mjs';

function sections(text) {
  const lines = text.trimEnd().split('\n');
  const result = new Map();
  let heading = '标题与基本信息';
  let key = heading;
  let body = [];
  visible(text).slice(0, lines.length).forEach((line, index) => {
    if (line.startsWith('## ')) {
      result.set(key, { heading, body });
      heading = line.slice(3).trim();
      key = heading;
      while (result.has(key)) key += ' '; // Also show repeated headings in malformed drafts.
      body = [];
    } else {
      body.push(lines[index]);
    }
  });
  result.set(key, { heading, body });
  return result;
}

function excerpt(lines, prefix) {
  const limit = 3;
  for (const line of lines.slice(0, limit)) {
    const snippet = line.slice(0, 160);
    console.log('  ' + prefix + ' ' + snippet + (line.length > snippet.length ? '…' : ''));
  }
  if (lines.length > limit) console.log('  … 另有 ' + (lines.length - limit) + ' 行');
}

export function describeReview(text, previous) {
  const current = sections(text);
  if (previous === undefined) {
    console.log('  首次审阅 · ' + text.trimEnd().split('\n').length + ' 行 · ' +
      [...current.values()].slice(1).map(({ heading }) => heading).join('、'));
    return;
  }
  if (text === previous) return console.log('  与上次审阅版本一致');
  const before = sections(previous);
  for (const key of new Set([...before.keys(), ...current.keys()])) {
    const old = before.get(key);
    const next = current.get(key);
    const removed = [...(old?.body ?? [])];
    const added = [...(next?.body ?? [])];
    if (old && next && removed.join('\n') === added.join('\n')) continue;
    let start = 0;
    while (start < removed.length && start < added.length && removed[start] === added[start]) start++;
    while (removed.length > start && added.length > start && removed.at(-1) === added.at(-1)) {
      removed.pop();
      added.pop();
    }
    console.log('  ' + (old ? next ? '修改' : '删除' : '新增') + '章节 · ' + (next ?? old).heading);
    excerpt(removed.slice(start), '-');
    excerpt(added.slice(start), '+');
  }
  if ([...before.keys()].join('\n') !== [...current.keys()].join('\n') &&
      before.size === current.size && [...before.keys()].every(key => current.has(key)))
    console.log('  章节顺序变化');
}
