import { digest, field, unfinished, visible } from './markdown.mjs';
import { local, optional, template, write } from './files.mjs';

const surfaces = ['API contract', 'Table schema', 'Message format', 'Configuration'];
const dimensions = ['Callers', 'Dependencies', 'Data', 'Configuration and deployment', 'Non-functional impact'];
const chapters = ['1. Overview', '2. File inventory', '3. Impact analysis',
  '4. Compatibility and rollback', '5. Regression scope', '6. Risk and rollout'];

function escape(value) {
  return value.replace(/[&|<>\r\n]/g, c => '&#' + c.charCodeAt(0) + ';');
}

export function renderImpact(scan, name) {
  const fields = {
    branch: escape(scan.branch), base: scan.base, snapshot: scan.snapshot,
    change: name || '{{issue or feature ID}}',
    files: scan.files.map(({ path, kind }) => {
      const module = path.includes('/') ? path.split('/')[0] : 'root';
      return ['|', escape(module), '|', escape(path), '|', kind, '| {{description}} | {{yes/no}} |'].join(' ');
    }).join('\n'),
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

export function checkImpact(text, scan, name) {
  if (!scan.files.length) throw Error('没有可核对的改动，请检查 Git 基线');
  if (/\{\{[^{}]+\}\}/.test(text)) throw Error('请填写 impact.md 中的占位符');
  const [, overview, inventory, analysis, , , risk] = split(visible(text), '## ', chapters);
  const change = field(overview, 'Change');
  if (name && change !== name) throw Error('影响报告中的变更名不匹配');
  for (const key of ['Services', 'Summary']) field(overview, key);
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
  field(risk, 'Rollout');
  if (level === 'high') {
    field(risk, 'Fallback');
    field(risk, 'Metrics');
  }
}

// A stand-alone invocation may return a draft. Sync must have a completed report.
export function impact(scan, name, required = false) {
  const file = name ? 'sdd/changes/' + name + '/impact.md' : 'sdd/impact.md';
  let report = optional(file);
  if (!visible(report).includes('Snapshot: ' + scan.snapshot)) {
    if (report) {
      const backup = local + '/impact-' + digest(report) + '.md';
      write(backup, report);
      console.log('旧稿备份：' + backup);
    }
    report = renderImpact(scan, name);
    write(file, report);
  }
  console.log('sdd-impact · ' + file + ' · ' + scan.files.length + ' files · 基线 ' + scan.base);
  try {
    checkImpact(report, scan, name);
    console.log('影响报告检查通过');
  } catch (error) {
    if (required) throw error;
    console.log('DRAFT · ' + error.message);
  }
}
