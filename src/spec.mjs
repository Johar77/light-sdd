import { field, normalize, slug, visible } from './markdown.mjs';

const operations = new Set(['ADDED', 'MODIFIED', 'REMOVED']);

// Keep original rule bodies (including examples). Parse structure only outside fences.
function parse(text, baseline) {
  const lines = normalize(text).split('\n');
  const view = visible(text);
  const rules = new Map();
  let section = baseline ? 'CURRENT' : null;
  let first = lines.length;
  let startCount = 0;
  let current;

  function finish(end) {
    if (!current) return;
    const { start, id } = current;
    const body = view.slice(start + 1, end);
    if (!baseline && !body.join('').trim()) throw Error('缺少规则正文：' + id);
    if (section === 'REMOVED') field(body, 'Reason', '原因');
    current.text = lines.slice(start, end).join('\n').replace(/\n+$/, '');
    current = null;
  }

  function endSection() {
    if (!baseline && section && rules.size === startCount) throw Error('空增量段：' + section);
  }

  for (const [index, line] of view.entries()) {
    if (line.startsWith('## ')) {
      finish(index);
      const title = line.slice(3).trim();
      if (baseline) {
        if (rules.size) throw Error('存量规格含无法安全合并的章节：' + title);
        continue;
      }
      endSection();
      if (operations.has(title)) {
        section = title;
        startCount = rules.size;
      } else if (section || /^[A-Z][A-Z_]+(?: Requirements)?$/.test(title)) {
        throw Error('不支持的增量标题：' + title);
      }
      continue;
    }
    if (!section || !line.startsWith('### ')) continue;
    finish(index);
    const id = line.match(/^### ([a-zA-Z][\w-]*) +\S/)?.[1];
    if (!id || rules.has(id)) throw Error('无效或重复的规则：' + line);
    current = { id, section, start: index };
    first = Math.min(first, index);
    rules.set(id, current);
  }
  finish(lines.length);
  endSection();
  return { header: lines.slice(0, first).join('\n').replace(/\n+$/, ''), rules };
}

export function parseChange(text, feature) {
  const domain = slug(field(visible(text), 'Domain', '能力域'));
  const { rules } = parse(text, false);
  if (feature && !rules.size) throw Error('Feature 需要规格增量');
  return { domain, rules };
}

export function merge(change, original, latest) {
  const base = parse(original, true).rules;
  const { header, rules } = parse(latest, true);
  for (const [id, rule] of change.rules) {
    if (base.get(id)?.text !== rules.get(id)?.text) throw Error('规则在变更期间发生冲突：' + id);
    if (rule.section === 'ADDED' && rules.has(id)) throw Error('规则已存在：' + id);
    if (rule.section !== 'ADDED' && !rules.has(id)) throw Error('找不到规则：' + id);
    if (rule.section === 'REMOVED') rules.delete(id);
    else rules.set(id, rule);
  }
  const heading = header || '# ' + change.domain + '\n\n## Requirements';
  const separator = latest.includes('\r\n') ? '\r\n' : '\n';
  const bom = latest.startsWith('\uFEFF') ? '\uFEFF' : '';
  const rendered = [heading, ...Array.from(rules.values(), rule => rule.text)].join('\n\n') + '\n';
  return bom + rendered.replaceAll('\n', separator);
}
