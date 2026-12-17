import { digest, field, unfinished, visible } from './markdown.mjs';
import { local, optional, template, write } from './files.mjs';

const surfaces = ['API contract', 'Table schema', 'Message format', 'Configuration'];
const dimensions = ['Callers', 'Dependencies', 'Data', 'Configuration and deployment', 'Non-functional impact'];
const chapters = ['1. Overview', '2. File inventory', '3. Impact analysis',
  '4. Compatibility and rollback', '5. Regression scope', '6. Risk and rollout'];

function escape(value) {
  return value.replace(/[&|<>\r\n]/g, c => '&#' + c.charCodeAt(0) + ';');
}

function inventoryLine({ path, kind }) {
  const module = path.includes('/') ? path.split('/')[0] : 'root';
  return ['|', escape(module), '|', escape(path), '|', kind, '| {{description}} | {{yes/no}} |'].join(' ');
}

export function renderImpact(scan, name) {
  const fields = {
    branch: escape(scan.branch), base: scan.base, snapshot: scan.snapshot,
    change: name || '{{issue or feature ID}}',
    files: scan.files.map(inventoryLine).join('\n'),
  };
  return template('impact').replace(/\{\{(files|branch|base|snapshot|change)\}\}/g, (_, key) => fields[key]);
}

function split(lines, prefix, expected) {
  const parts = [[]];
  for (const line of lines) {
    if (!line.startsWith(prefix)) {
      parts.at(-1).push(line);
      continue;
    }
    const title = expected[parts.length - 1];
    if (!title || line !== prefix + title) throw Error('影响报告章节不匹配：' + line);
    parts.push([]);
  }
  for (const [i, title] of expected.entries()) {
    if (unfinished(parts[i + 1]?.join('\n').trim())) throw Error('请补全影响报告：' + title);
  }
  return parts;
}

function table(lines, count) {
  const rows = lines.filter(l => l.startsWith('|')).map(l => l.split('|').slice(1, -1).map(s => s.trim()));
  if (rows.length < 3 || rows.some(row => row.length !== count || row.some(s => !s))) {
    throw Error('影响报告表格行列不完整');
  }
  return rows.slice(2);
}

export function checkImpact(text, scan, name, { quick = false, target = '', needsReview = false } = {}) {
  if (!scan.files.length) throw Error('没有可核对的改动，请检查 Git 基线');
  if (/\{\{[^{}]+\}\}/.test(text)) throw Error('请填写 impact.md 中的占位符');
  const [, overview, inventory, analysis, , , risk] = split(visible(text), '## ', chapters);
  const change = field(overview, 'Change');
  if (name && change !== name) throw Error('影响报告中的变更名不匹配');
  for (const key of ['Services', 'Summary']) field(overview, key);
  if (needsReview || overview.some(line => line.startsWith('Review:'))) field(overview, 'Review');
  if (field(overview, 'Snapshot') !== scan.snapshot || field(overview, 'Baseline') !== scan.base ||
      field(overview, 'Branch') !== escape(scan.branch)) throw Error('影响报告与 Git 差异不匹配');

  const expected = new Map(scan.files.map(f => [escape(f.path), f.kind]));
  for (const [module, file, kind, note, compatibility] of table(inventory, 5)) {
    if (expected.get(file) !== kind || unfinished(module) || unfinished(note) ||
        !/^(yes|no|n\/a)$/i.test(compatibility)) throw Error('请核对文件清单：' + file);
    expected.delete(file);
  }
  if (expected.size) throw Error('文件清单缺少：' + [...expected.keys()].join(', '));

  const [matrix] = split(analysis, '### ', dimensions);
  const seen = new Map();
  for (const [type, flag, contract, consumer, proof, action] of table(matrix, 6)) {
    const changed = flag.toLowerCase();
    if (!surfaces.includes(type) || !['yes', 'no'].includes(changed) ||
        unfinished(contract) || unfinished(proof) || (seen.has(type) && seen.get(type) !== changed))
      throw Error('契约声明有误：' + type);
    if (changed === 'yes' && (unfinished(consumer) || unfinished(action)))
      throw Error('请写明消费方、证据和联动改造结论：' + type);
    seen.set(type, changed);
  }
  for (const type of surfaces) if (!seen.has(type)) throw Error('缺少契约声明：' + type);
  const level = field(risk, 'Risk').toLowerCase();
  if (!['low', 'medium', 'high'].includes(level)) throw Error('请使用 High / Medium / Low');
  if (quick && (level !== 'low' || [...seen.values()].includes('yes')))
    throw Error('快速修复只接受 Low 风险且四类契约均无变化，请运行 sdd-continue --standard' + target + ' 转入标准流程');
  field(risk, 'Rollout');
  if (level === 'high') {
    field(risk, 'Fallback');
    field(risk, 'Metrics');
  }
}

function refreshReport(report, scan, saved) {
  const lines = report.split('\n');
  const view = visible(report);
  const start = view.indexOf('## ' + chapters[1]);
  const end = view.indexOf('## ' + chapters[2]);
  if (start < 0 || end <= start) throw Error('无法保留影响报告：请修复文件清单和影响分析章节后重试');

  const rowIndexes = view.map((line, index) => line.startsWith('|') && index > start && index < end ? index : -1)
    .filter(index => index >= 0);
  if (rowIndexes.length < 2) throw Error('无法保留影响报告：请修复文件清单表头后重试');
  const [, separator, ...data] = rowIndexes;
  const oldRows = new Map();
  for (const index of data) {
    const values = lines[index].split('|').slice(1, -1).map(value => value.trim());
    if (values.length !== 5 || !values[1] || oldRows.has(values[1]))
      throw Error('无法保留影响报告：请修复文件清单的格式或重复路径后重试');
    oldRows.set(values[1], values);
  }

  const previous = saved?.base === scan.base && view.includes('Snapshot: ' + saved.snapshot)
    ? new Map(saved.files) : new Map();
  const recheck = ' {{recheck for the current diff}}';
  const rows = scan.files.map(file => {
    const path = escape(file.path);
    const old = oldRows.get(path);
    if (!old) return inventoryLine(file);
    const [kind, fingerprint] = previous.get(path) ?? [];
    if (kind !== file.kind || fingerprint !== file.fingerprint || old[2] !== file.kind) {
      old[2] = file.kind;
      if (!old[3].includes(recheck.trim())) old[3] += recheck;
    }
    return '| ' + old.join(' | ') + ' |';
  });

  const details = { Branch: escape(scan.branch), Baseline: scan.base, Snapshot: scan.snapshot };
  for (const [key, value] of Object.entries(details)) {
    const index = view.findIndex((line, index) => index < start && line.startsWith(key + ':'));
    if (index < 0) throw Error('无法保留影响报告：缺少字段 ' + key);
    lines[index] = key + ': ' + value;
  }

  const reviewIndex = view.findLastIndex((line, index) => index < start && line.startsWith('Review:'));
  const review = 'Review: {{confirm retained contract, consumer, regression and rollout conclusions for this diff}}';
  if (reviewIndex >= 0) lines[reviewIndex] = review;
  for (const index of data.reverse()) lines.splice(index, 1);
  lines.splice(separator + 1, 0, ...rows);
  if (reviewIndex < 0) lines.splice(start, 0, review, '');
  return lines.join('\n');
}

// A stand-alone invocation may return a draft. Sync must have a completed report.
export function impact(scan, name, options = {}) {
  const file = name ? 'sdd/changes/' + name + '/impact.md' : 'sdd/impact.md';
  const metadata = local + '/impact-index-' + (name ? 'change-' + name : 'standalone') + '.json';
  let report = optional(file);
  const rawMetadata = optional(metadata);
  const saved = rawMetadata ? JSON.parse(rawMetadata) : null;
  let needsReview = saved?.snapshot === scan.snapshot && saved.needsReview === true;
  if (!visible(report).includes('Snapshot: ' + scan.snapshot)) {
    if (report) {
      const backup = local + '/impact-' + digest(report) + '.md';
      write(backup, report);
      console.log('旧稿备份：' + backup);
      report = refreshReport(report, scan, saved);
      needsReview = true;
      console.log('已复用原报告内容，请复核标记的条目和交付结论');
    } else {
      report = renderImpact(scan, name);
    }
    write(file, report);
  }
  const snapshot = JSON.stringify({ snapshot: scan.snapshot, base: scan.base, needsReview,
    files: scan.files.map(file => [escape(file.path), [file.kind, file.fingerprint]]) });
  if (rawMetadata !== snapshot) write(metadata, snapshot);
  console.log('sdd-impact · ' + file + ' · ' + scan.files.length + ' files · 基线 ' + scan.base);
  try {
    checkImpact(report, scan, name, { ...options, needsReview });
    console.log('影响报告检查通过');
  } catch (error) {
    if (options.required) throw error;
    console.log('DRAFT · ' + error.message);
  }
}
