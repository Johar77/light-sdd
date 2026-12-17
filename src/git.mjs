import { spawnSync } from 'node:child_process';
import { lstatSync, readFileSync, readlinkSync } from 'node:fs';
import { digest } from './markdown.mjs';

function git(...args) {
  const r = spawnSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.error) throw r.error;
  if (r.status) throw Error(r.stderr.trim() || 'Git 命令失败');
  return r.stdout;
}

export function baseline(ref = 'HEAD') {
  if (git('rev-parse', '--show-prefix').trim()) throw Error('请在 Git 仓库根目录运行');
  return git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim();
}

export function planningBase() {
  // An unborn branch can still host planning documents.
  const r = spawnSync('git', ['rev-parse', '--verify', '--quiet', 'HEAD'], { encoding: 'utf8' });
  if (r.status === 1) return null;
  if (r.error) throw r.error;
  if (r.status) throw Error(r.stderr.trim() || '无法读取 Git 基线');
  return r.stdout.trim();
}

const pathspec = ['--', '.', ...['.local', 'changes', 'archive', 'impact.md'].map(p => ':(exclude)sdd/' + p)];
const paths = text => text.split('\0').filter(Boolean);
const status = { A: 'Added', D: 'Deleted', M: 'Modified', T: 'Modified' };

function content(file) {
  if (file.kind === 'Deleted') return null;
  const info = lstatSync(file.path);
  if (info.isSymbolicLink()) return ['link', readlinkSync(file.path)];
  if (!info.isFile()) throw Error('请单独核对嵌套仓库或特殊文件：' + file.path);
  return [info.mode, digest(readFileSync(file.path))];
}

// Compare the net working tree to the immutable base, even after intermediate commits.
export function inspect(ref) {
  const base = baseline(ref);
  const branch = git('branch', '--show-current').trim() || 'detached';
  const pairs = paths(git('diff', '--no-renames', '--no-ext-diff', '--no-textconv',
    '--name-status', '-z', base, ...pathspec));
  const files = [];
  for (let i = 0; i < pairs.length; i += 2) {
    const kind = status[pairs[i]];
    if (!kind) throw Error('无法分析未合并的路径：' + pairs[i + 1]);
    files.push({ path: pairs[i + 1], kind });
  }
  for (const path of paths(git('ls-files', '--others', '--exclude-standard', '-z', ...pathspec))) {
    files.push({ path, kind: 'Added' });
  }
  const contents = files.map(f => content(f));
  const snapshot = digest(JSON.stringify([base, branch, files.map((f, index) => [f.path, f.kind, contents[index]])]));
  files.forEach((file, index) => { file.fingerprint = digest(JSON.stringify(contents[index])); });
  return { base, branch, files, snapshot };
}
