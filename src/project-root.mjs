import { spawnSync } from 'node:child_process';
import { realpathSync, lstatSync } from 'node:fs';
import { join, relative } from 'node:path';

export function projectRoot(requested) {
  if (requested === '') throw Error('--project 需要目标仓库根目录');
  const cwd = realpathSync(requested ?? process.cwd());
  const git = spawnSync('git', ['-C', cwd, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' });
  if (git.error) throw git.error;
  if (git.status) {
    if (requested && lstatSync(join(cwd, 'sdd'), { throwIfNoEntry: false })?.isDirectory()) return cwd;
    throw Error('无法识别 Git 工作树，请用 --project 指定目标仓库根目录');
  }
  const root = realpathSync(git.stdout.trimEnd());
  if (requested && relative(root, cwd)) throw Error('--project 必须指向仓库根目录：' + root);
  return root;
}
