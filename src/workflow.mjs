import { field, normalize, unfinished, visible } from './markdown.mjs';
import { parseChange } from './spec.mjs';
import { currentWave, taskWaves } from './waves.mjs';

const investigation = ['Reproduction and Actual Behavior', 'Expected Behavior', 'Preserved Behavior', 'Investigation Evidence'];

export function workflow(kind) {
  if (kind === 'quick') return [{ id: 'bugfix', requires: [], carriesTasks: true, sections: [
    ...investigation, 'Root Cause Validation', 'Minimal Fix', 'Tasks', 'Evidence',
  ] }];
  const first = kind === 'fix' ? 'bugfix' : 'requirements';
  const downstream = kind === 'fix' ? [] : [first];
  return [
    { id: first, requires: [], confirm: kind === 'new', sections: kind === 'fix'
      ? investigation : [] },
    { id: 'design', requires: downstream, sections: [
      ...(kind === 'fix' ? ['Root Cause Validation'] : []),
      'Architecture','Data Flow','Interfaces','Data Models','Error Handling','Unit Testing Strategy'
    ] },
    { id: 'task', requires: downstream, sections: ['Tasks','Evidence'] }
  ];
}

// The drafts whose dependencies are satisfied: written together, approved together.
export function pending(nodes, approved) {
  return nodes.filter(n => !approved[n.id] && n.requires.every(d => approved[d]));
}

export function ready(nodes, approved) {
  return pending(nodes, approved)[0];
}

const titles = new Map(Object.entries({
  '复现与实际结果': 'Reproduction and Actual Behavior', '预期结果': 'Expected Behavior',
  '保留行为': 'Preserved Behavior', '调查证据': 'Investigation Evidence',
  '根因验证': 'Root Cause Validation', '最小修复': 'Minimal Fix', '架构': 'Architecture', '数据流': 'Data Flow',
  '接口': 'Interfaces', '数据模型': 'Data Models', '错误处理': 'Error Handling',
  '单元测试策略': 'Unit Testing Strategy', '任务清单': 'Tasks', '验证记录': 'Evidence',
  '任务依赖图': 'Task Dependency Graph',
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
function taskSections(text) {
  const lines = visible(text);
  const parts = sections(lines);
  const list = parts.get('Tasks');
  const graph = parts.get('Task Dependency Graph');
  const record = parts.get('Evidence');
  if (!list || !record || list.index >= record.index)
    throw Error('task.md 需要按顺序包含 Tasks 和 Evidence 章节');
  if (record.end !== lines.length && (record.end !== graph?.index || graph.end !== lines.length))
    throw Error('Evidence 后只能放末尾的 Task Dependency Graph');
  if (graph && graph.index < list.index) throw Error('Task Dependency Graph 必须在 Tasks 之后');
  const items = [];
  for (const [index, line] of lines.entries()) {
    const title = graph ? line.trimStart() : line;
    const match = box.exec(title);
    if (graph && !match && /^\s*[-+*]\s+\[[ xX]\]/.test(line))
      throw Error('任务格式应为 - [ ] 1. 任务组 或缩进的 - [ ] 1.1 子任务');
    if (!graph && /^\s+- \[[ xX]\] +\d+\.\d+ +/.test(line))
      throw Error('编号子任务需要 Task Dependency Graph');
    if (!match) continue;
    if (index <= list.index || index >= list.end) throw Error('任务只能写在 Tasks 章节');
    const indent = line.length - title.length;
    let end = index + 1;
    while (lines[end]) {
      const detail = lines[end].trimStart();
      if (lines[end].length - detail.length <= indent || (graph && box.test(detail))) break;
      end++;
    }
    items.push({ index, indent, done: match[1] !== ' ', text: lines.slice(index, end).join('\n').trimStart() });
  }
  if (!items.length) throw Error('任务清单至少需要一个 Markdown 复选框');
  return {
    items, graph, start: list.index, boundary: record.index, afterEvidence: record.end,
    record: lines.slice(record.index + 1, record.end),
  };
}

export function tasks(text) {
  const { graph, ...list } = taskSections(text);
  const waves = graph
    ? taskWaves(list.items, normalize(text).split('\n').slice(graph.index + 1, graph.end).join('\n'))
    : [];
  return { ...list, items: graph ? waves.flat() : list.items, waves, current: currentWave(waves) };
}

// Only task checkmarks and the evidence body can change without another approval.
export function scope(id, text, carriesTasks = false) {
  if (id !== 'task' && !carriesTasks) return normalize(text);
  const { items, boundary, afterEvidence } = taskSections(text);
  const source = normalize(text).split('\n');
  // The trailing dependency graph belongs to the reviewed scope, even after Evidence.
  source.splice(boundary, afterEvidence - boundary);
  for (const { index } of items) source[index] = source[index].replace(/^(\s*)- \[[ xX]\]/, '$1- [ ]');
  return source.join('\n').trimEnd();
}

export function check(node, text) {
  if (!text) return ['缺少文档'];
  const lines = visible(text);
  const problems = [];
  // Placeholders are reported once for the whole draft, so they never add per-item noise.
  const draft = value => unfinished(value) && !/\{\{[^{}]+\}\}/.test(value);
  if (!lines.some(line => /^# \S/.test(line))) problems.push('缺少文档标题');
  let parts;
  try { parts = sections(lines); }
  catch (error) { return [...problems, error.message]; }

  if (node.id === 'requirements' || node.id === 'bugfix') {
    try {
      const { rules } = parseChange(text, node.id === 'requirements');
      if (node.carriesTasks && rules.size) problems.push('规格变化请先用 sdd-continue --standard 转入标准流程');
      for (const { id, text: rule } of rules.values()) {
        if (draft(rule.split('\n').slice(1).join('\n'))) problems.push('规则内容未完成：' + id);
      }
    } catch (error) { problems.push(error.message); }
    if (node.id === 'bugfix' && !lines.some(l => /^(Related rules:|对应规格：)\s*\S/.test(l)))
      problems.push('请注明关联规则或 None');
  }

  for (const key of node.sections) {
    const part = parts.get(key);
    if (!part) { problems.push('缺少章节或正文：' + key); continue; }
    if (key === 'Evidence') continue;
    const body = lines.slice(part.index + 1, part.end).join('\n').trim();
    if (!body) problems.push('缺少章节或正文：' + key);
    else if (draft(body)) problems.push('章节内容未完成：' + key);
  }

  if (node.id === 'task' || node.carriesTasks) {
    try {
      for (const item of tasks(text).items) {
        if (draft(item.text.replace(boxMark, '').trim())) problems.push('任务内容未完成：' + item.text);
      }
    } catch (error) { problems.push(error.message); }
  }

  try {
    if (/\{\{[^{}]+\}\}/.test(visible(scope(node.id, text, node.carriesTasks)).join('\n'))) problems.push('存在未替换的模板占位符');
  } catch (error) { problems.push(error.message); }
  return [...new Set(problems)];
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
