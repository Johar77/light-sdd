import { readFileSync, renameSync, unlinkSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { exists, optional, safe, write } from './files.mjs';
import { closeChange } from './change.mjs';
import { inspect } from './git.mjs';
import { digest } from './markdown.mjs';
import { evidence } from './workflow.mjs';
import { parseChange, merge } from './spec.mjs';
import { impact } from './impact.mjs';

function fingerprint(change, scan) {
  const docs = change.nodes.map(n => change.content(n.id));
  return digest(JSON.stringify([scan.snapshot, docs, optional('sdd/check.mjs')]));
}

export function verified(change) {
  if (!change.applied || !change.state.verified) return false;
  return change.state.verified === fingerprint(change, inspect(change.state.base || 'HEAD'));
}

function projectCheck(change) {
  if (!exists('sdd/check.mjs')) return;
  const result = spawnSync(process.execPath, ['sdd/check.mjs', change.name], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error('项目检查失败，未归档');
}

export function deliver(change, sync) {
  if (change.next) throw Error('未确认 ' + change.next.id + '.md');
  if (!change.applied) throw Error('当前变更待开工，请先运行 sdd-apply' + change.target);
  if (!sync) {
    delete change.state.verified;
    change.save();
  }
  evidence(change.content(change.taskId));
  const ref = change.state.base || 'HEAD';
  const scan = inspect(ref);
  if (!scan.files.length) throw Error('当前基线没有可验证的实现差异');
  const stamp = fingerprint(change, scan);
  if (sync && stamp !== change.state.verified) throw Error('尚未验证或版本变化，请先运行 sdd-verify' + change.target);

  projectCheck(change);
  if (fingerprint(change, inspect(ref)) !== stamp)
    throw Error('检查期间代码或文档发生变化，请复核并重新验证');

  if (!sync) {
    change.state.verified = stamp;
    change.save();
    console.log('已验证 · ' + scan.files.length + ' files · 下一步：sdd-sync' + change.target);
    return;
  }

  impact(scan, change.name, { required: true, quick: change.state.kind === 'quick', target: change.target });
  const first = change.nodes[0].id;
  const delta = parseChange(change.content(first), first === 'requirements');
  const file = 'sdd/specs/' + delta.domain + '/spec.md';
  const base = Object.hasOwn(change.state.specs, delta.domain) ? change.state.specs[delta.domain] : '';
  const original = exists(file) ? readFileSync(file) : null;
  const updated = delta.rules.size ? merge(delta, base, original?.toString('utf8') || '') : null;
  const date = new Date().toLocaleDateString('sv-SE');
  const archive = 'sdd/archive/' + date + '-' + change.name;
  archiveChange(change.folder, archive, file, original, updated);
  closeChange(change.state);
  unlinkSync(change.ledger);
  console.log('已归档：' + archive + '\n规格变更：' + delta.rules.size);
}

// Only restore the spec if moving the change failed. A cleanup error after a
// successful move must not roll back rules already represented by the archive.
export function archiveChange(source, target, spec, previous, updated) {
  if (exists(target)) throw Error('归档已存在：' + target);
  mkdirSync(safe('sdd/archive'), { recursive: true });
  if (updated !== null) write(spec, updated);
  try {
    renameSync(safe(source), safe(target));
  } catch (error) {
    if (updated !== null) {
      if (previous === null) unlinkSync(safe(spec));
      else write(spec, previous);
    }
    throw error;
  }
}
