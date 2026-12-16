import { spawnSync } from 'node:child_process';
import { realpathSync, lstatSync } from 'node:fs';
import { join, relative } from 'node:path';

export function projectRoot(requested, { allowUninitialized = false } = {}) {
  if (requested === '') throw Error('--project 需要目标仓库根目录');
  const cwd = realpathSync(requested ?? process.cwd());
  if (!lstatSync(cwd).isDirectory()) throw Error('--project 需要目录路径：' + cwd);
  const git = spawnSync('git', ['-C', cwd, 'rev-parse', '--show-toplevel'], {
    encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' },
  });
  if (git.error) throw git.error;
  if (git.status !== 0) {
    if (!git.stderr.startsWith('fatal: not a git repository'))
      throw Error(git.stderr.trim() || '无法定位 Git 工作树');
    if (requested && (allowUninitialized || lstatSync(join(cwd, 'sdd'), { throwIfNoEntry: false })?.isDirectory()))
      return cwd;
    throw Error('无法识别 Git 工作树，请用 --project 指定目标仓库根目录');
  }
  const root = realpathSync(git.stdout.trimEnd());
  if (requested && relative(root, cwd)) throw Error('--project 必须指向仓库根目录：' + root);
  return root;
}
