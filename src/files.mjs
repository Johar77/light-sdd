import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { normalize } from './markdown.mjs';

export const local = 'sdd/.local';

// All project writes stay under the selected working directory, including on Windows junctions.
export function safe(file) {
  const absolute = resolve(file);
  const child = relative(process.cwd(), absolute);
  if (!child || isAbsolute(child) || child.split(sep)[0] === '..') throw Error('越界路径：' + file);
  for (let p = absolute; p !== process.cwd(); p = dirname(p)) {
    if (lstatSync(p, { throwIfNoEntry: false })?.isSymbolicLink()) throw Error('拒绝链接路径：' + p);
  }
  return file;
}

export const exists = file => existsSync(safe(file));
export const read = file => normalize(readFileSync(safe(file), 'utf8'));
export const optional = file => exists(file) ? read(file) : '';

export function write(file, data, exclusive = false) {
  safe(file);
  mkdirSync(dirname(file), { recursive: true });
  if (exclusive) return writeFileSync(file, data, { flag: 'wx' });
  const temp = file + '.' + randomUUID() + '.tmp';
  try {
    writeFileSync(temp, data, { flag: 'wx' });
    renameSync(temp, file);
  } finally {
    rmSync(temp, { force: true });
  }
}

export function locked(action) {
  const lock = local + '/lock';
  mkdirSync(safe(local), { recursive: true });
  try {
    mkdirSync(safe(lock));
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw Error('另一个命令正在执行。若异常退出，请确认后清理 ' + lock);
  }
  try {
    if (!exists(local + '/.gitignore')) write(local + '/.gitignore', '*\n', true);
    return action();
  } finally {
    rmdirSync(lock);
  }
}

export function template(id, kind) {
  const filename = kind === 'quick' && id === 'bugfix' ? 'quick-fix' : id;
  const custom = 'sdd/templates/' + filename + '.md';
  const builtin = new URL('../templates/' + filename + '.md', import.meta.url);
  const text = exists(custom) ? read(custom) : normalize(readFileSync(builtin, 'utf8'));
  if (id !== 'design') return text;
  if (kind === 'fix') return text.replace('Bug fixes only. ', '');
  return text.replace(/^## (Root Cause Validation|根因验证)\n(?:^(?!## ).*\n?)*/m, '');
}
