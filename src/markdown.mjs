import { createHash } from 'node:crypto';

export const digest = data => createHash('sha256').update(data).digest('hex');
export const normalize = text => text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');

export function slug(value) {
  if (!value || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(value) ||
      /^(con|prn|aux|nul|com\d|lpt\d)$/.test(value)) {
    throw Error('名称必须由小写英文、数字和短横线组成');
  }
  return value;
}

// One entry per source line, so parsing can ignore examples without dropping them on write.
export function visible(text) {
  let fence;
  return normalize(text).split('\n').map(line => {
    if (fence) {
      if (fence.test(line)) fence = null;
      return '';
    }
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})/)?.[1];
    if (!marker) return line.trimEnd();
    fence = new RegExp('^ {0,3}' + marker[0] + '{' + marker.length + ',}\\s*$');
    return '';
  });
}

export const unfinished = value => !value?.trim() || /\{\{[^{}]+\}\}/.test(value) ||
  /^(?:unknown|tbd|todo|pending|n\/a|none|[-—]|待填|未执行|待确认|未知)$/i.test(value.trim());

export function field(lines, name, alias) {
  const keys = [name + ':', ...(alias ? [alias + '：'] : [])];
  const matches = lines.filter(line => keys.some(key => line.startsWith(key)));
  const value = matches[0]?.replace(/^[^:：]+[:：]/, '').trim();
  if (matches.length !== 1 || unfinished(value)) throw Error('缺少、重复或未完成的字段：' + name);
  return value;
}
