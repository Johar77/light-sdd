import { posix } from 'node:path';
import { unfinished } from './markdown.mjs';

function values(lines, key, id, required) {
  const matches = lines.filter(line => line.startsWith(key));
  if (!matches.length && !required) return;
  const value = matches[0]?.slice(key.length).trim();
  if (matches.length !== 1 || !value) throw Error('任务 ' + id + ' 需要一行 ' + key);
  if (value === '-') return [];
  return value.split(',').map(part => part.trim());
}

function writePath(value) {
  // Compare conservatively across Windows and POSIX checkouts.
  const path = posix.normalize(value.replaceAll('\\', '/')).toLowerCase();
  if (unfinished(value) || /[:*?"<>|`]/.test(value) || path.startsWith('/') ||
      path.endsWith('/') || path === '.' || path === '..' || path.startsWith('../'))
    throw Error('Writes 需要项目相对文件路径：' + value);
  return path;
}

// Groups summarize their children. Only leaves are scheduled or counted.
function executableTasks(items) {
  const leaves = [];
  const seen = new Set();
  let group;
  for (const [index, item] of items.entries()) {
    const [title] = item.text.split('\n', 1);
    const match = title.match(/^- \[[ xX]\] +(\d+(?:\.\d+)*)\.? +(.+)$/);
    if (!match || (unfinished(match[2]) && !match[2].includes('{{')))
      throw Error('分批任务需要编号和内容：' + title);
    const id = match[1];
    if (seen.has(id)) throw Error('任务编号重复：' + id);
    seen.add(id);
    if (!item.indent) {
      group = null;
      if (items[index + 1]?.indent) {
        if (!/^\d+$/.test(id)) throw Error('任务组需要整数编号：' + id);
        group = { id, done: item.done };
        continue;
      }
    } else {
      if (!group || !/^\d+\.\d+$/.test(id) || !id.startsWith(group.id + '.'))
        throw Error('子任务编号与任务组不匹配：' + id);
      if (group.done && !item.done) throw Error('任务组 ' + group.id + ' 仍有未完成子任务：' + id);
    }
    leaves.push({ ...item, id, title });
  }
  return leaves;
}

function indexTasks(items, automatic) {
  const tasks = new Map();
  for (const item of executableTasks(items)) {
    const { id } = item;
    const lines = item.text.split('\n').slice(1).map(line => line.trim().replace(/^- +/, ''));
    const dependencies = values(lines, 'Depends on:', id, automatic) ?? [];
    const declared = values(lines, 'Writes:', id, automatic);
    // In narrative plans, conservatively separate tasks naming the same file.
    const fileRef = /`((?:[\p{L}\d_.-]+[\\/])+[\p{L}\d_.-]+\.[a-zA-Z0-9]+)`/gu;
    const paths = declared ?? Array.from(item.text.matchAll(fileRef), match => match[1]);
    const writes = paths.map(writePath);
    tasks.set(id, { ...item, dependencies, writes, exclusive: declared?.length === 0 });
  }
  for (const task of tasks.values()) {
    for (const id of task.dependencies) {
      if (!tasks.has(id)) throw Error('任务 ' + task.id + ' 依赖未知任务：' + id);
    }
  }
  return tasks;
}

function conflict(batch, task) {
  if (!batch.length) return false;
  if (task.exclusive) return true;
  return batch.some(other => other.exclusive || other.writes.some(path => task.writes.includes(path)));
}

function automaticWaves(tasks) {
  // Build the full schedule from the approved plan, independent of checkbox progress.
  const remaining = new Map(tasks);
  const waves = [];
  while (remaining.size) {
    const batch = [];
    for (const task of remaining.values()) {
      if (task.dependencies.some(id => remaining.has(id)) || conflict(batch, task)) continue;
      batch.push(task);
    }
    if (!batch.length) throw Error('任务存在循环依赖：' + [...remaining.keys()].join(', '));
    waves.push(batch);
    for (const task of batch) remaining.delete(task.id);
  }
  return waves;
}

function explicitWaves(tasks, waves) {
  if (!Array.isArray(waves) || !waves.length) throw Error('waves 需要非空批次数组');
  const remaining = new Map(tasks);
  const result = [];
  for (const wave of waves) {
    if (wave?.id !== result.length || !Array.isArray(wave.tasks) || !wave.tasks.length)
      throw Error('批次 id 必须从 0 连续编号，每批至少一个任务');
    const batch = [];
    for (const id of wave.tasks) {
      const task = remaining.get(id);
      if (!task || batch.includes(task)) throw Error('批次中的任务未知或重复：' + JSON.stringify(id));
      if (task.dependencies.some(dep => remaining.has(dep))) throw Error('任务 ' + id + ' 的依赖必须在更早批次');
      if (conflict(batch, task)) throw Error('同批任务文件冲突（Writes）：' + id);
      batch.push(task);
    }
    result.push(batch);
    for (const task of batch) remaining.delete(task.id);
  }
  if (remaining.size) throw Error('批次遗漏任务：' + [...remaining.keys()].join(', '));
  return result;
}

export function taskWaves(items, source) {
  const block = source.trim().match(/^```json[ \t]*\n([\s\S]*)\n```$/);
  if (!block) throw Error('Task Dependency Graph 需要一个 json 代码块');
  let plan;
  try { plan = JSON.parse(block[1]); }
  catch { throw Error('Task Dependency Graph 包含无效 JSON'); }
  // Older flat plans computed the schedule from Depends on and Writes.
  const automatic = plan?.waves === 'auto' && items.every(item => !item.indent);
  const tasks = indexTasks(items, automatic);
  return automatic ? automaticWaves(tasks) : explicitWaves(tasks, plan?.waves);
}

export function currentWave(waves) {
  const index = waves.findIndex(batch => batch.some(task => !task.done));
  if (index === -1) return;
  for (const batch of waves.slice(index + 1)) {
    const early = batch.find(task => task.done);
    if (early) throw Error('跨批次勾选任务 ' + early.id + '，请核对第 ' + (index + 1) + ' 批的未完成任务');
  }
  return { number: index + 1, pending: waves[index].filter(task => !task.done) };
}
