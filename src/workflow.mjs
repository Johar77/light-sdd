import { field, normalize, visible } from './markdown.mjs';
import { parseChange } from './spec.mjs';

export function workflow(kind) {
  const first = kind === 'fix' ? 'bugfix' : 'requirements';
  return [
    { id: first, requires: [], sections: kind === 'fix'
      ? ['Reproduction and Actual Behavior','Expected Behavior','Preserved Behavior','Investigation Evidence'] : [] },
    { id: 'design', requires: [first], sections: [
      ...(kind === 'fix' ? ['Root Cause Validation'] : []),
      'Architecture','Data Flow','Interfaces','Data Models','Error Handling','Unit Testing Strategy'
    ] },
    { id: 'task', requires: ['design'], sections: ['Tasks','Evidence'] }
  ];
}

export function ready(nodes, approved) {
  return nodes.find(n => !approved[n.id] && n.requires.every(d => approved[d]));
}

const titles = new Map(Object.entries({
  '复现与实际结果': 'Reproduction and Actual Behavior', '预期结果': 'Expected Behavior',
  '保留行为': 'Preserved Behavior', '调查证据': 'Investigation Evidence',
  '根因验证': 'Root Cause Validation', '架构': 'Architecture', '数据流': 'Data Flow',
  '接口': 'Interfaces', '数据模型': 'Data Models', '错误处理': 'Error Handling',
  '单元测试策略': 'Unit Testing Strategy', '任务清单': 'Tasks', '验证记录': 'Evidence',
}));

function sections(lines) {
  const result = new Map();
  let previous;
  for (const [index, line] of lines.entries()) {
    if (!line.startsWith('## ')) continue;
    const title = line.slice(3).trim();
    const key = titles.get(title) || title;
    if (result.has(key)) throw Error('章节重复：' + key);
    if (previous) previous.end = index;
    previous = { index, end: lines.length };
    result.set(key, previous);
  }
  return result;
}

const box = /^- \[([ xX])\] +\S/;
const boxMark = /^- \[[ xX]\]/;
export function tasks(text) {
  const lines = visible(text);
  const parts = sections(lines);
  const list = parts.get('Tasks');
  const record = parts.get('Evidence');
  if (!list || !record || list.index >= record.index || record.end !== lines.length)
    throw Error('task.md 需要 Tasks 和末尾的 Evidence 章节');
  const items = [];
  for (const [index, line] of lines.entries()) {
    const match = box.exec(line);
    if (!match) continue;
    if (index <= list.index || index >= list.end) throw Error('任务只能写在 Tasks 章节');
    let end = index + 1;
    while (/^[ \t]+\S/.test(lines[end] || '')) end++;
    items.push({ index, done: match[1] !== ' ', text: lines.slice(index, end).join('\n') });
  }
  if (!items.length) throw Error('任务清单至少需要一个 Markdown 复选框');
  return { items, record: lines.slice(record.index + 1), boundary: record.index };
}

// Only task checkmarks and the evidence body can change without another approval.
export function scope(id, text) {
  if (id !== 'task') return normalize(text);
  const { items, boundary } = tasks(text);
  const source = normalize(text).split('\n').slice(0, boundary);
  for (const { index } of items) source[index] = source[index].replace(boxMark, '- [ ]');
  return source.join('\n').trimEnd();
}

export function validate(node, text) {
  const lines = visible(text);
  if (!lines.some(line => /^# \S/.test(line)) || /\{\{[^{}]+\}\}/.test(visible(scope(node.id, text)).join('\n')))
    throw Error('请填写文档标题并替换模板占位符');
  if (node.id === 'requirements' || node.id === 'bugfix') {
    parseChange(text, node.id === 'requirements');
    if (node.id === 'requirements') return;
    if (!lines.some(l => /^(Related rules:|对应规格：)\s*\S/.test(l)))
      throw Error('请注明关联规则或 None');
  }
  const parts = sections(lines);
  for (const key of node.sections) {
    const part = parts.get(key);
    if (!part || (key !== 'Evidence' && !lines.slice(part.index + 1, part.end).join('').trim()))
      throw Error('缺少章节或正文：' + key);
  }
}

export function evidence(text) {
  const { items, record } = tasks(text);
  if (items.some(item => !item.done)) throw Error('还有未完成的任务');
  const fields = { Command:'命令', Red:'红灯', Green:'绿灯', Regression:'回归',
    Coverage:'规格覆盖', 'Code review':'代码审查', Verdict:'结论' };
  for (const [name, alias] of Object.entries(fields)) {
    const value = field(record, name, alias);
    if (name === 'Verdict' && value !== 'PASS') throw Error('代码审查或规格验证未通过');
  }
}
