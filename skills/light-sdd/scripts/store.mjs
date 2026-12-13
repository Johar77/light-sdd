import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export function check(ok, field, message = 'Invalid input', exit = 2) {
  if (!ok) throw Object.assign(new Error(message), { field, exit });
}
const conflict = (ok, field) => check(ok, field, 'Changed or locked; preview again', 4);
const device = /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i;
export function slug(value) {
  check(typeof value === 'string' && value.length <= 64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && !device.test(value), 'slug');
  return value;
}
async function stat(file) {
  try { return await fs.lstat(file); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
}

// All paths are relative to the real project root. Never traverse junctions.
async function locate(root, relative, create = false) {
  check(typeof relative === 'string', 'path');
  const parts = relative.split('/');
  let current = await fs.realpath(root);
  for (const [i, part] of parts.entries()) {
    check(part && !/[<>:"\\|?*\x00-\x1f]|[. ]$/.test(part) && !device.test(part), 'path');
    const leaf = i === parts.length - 1;
    if (relative.startsWith('sdd/') && await stat(current)) {
      const clash = (await fs.readdir(current)).some(name => name !== part && name.toLowerCase() === part.toLowerCase());
      check(!clash, 'path', 'Case collision');
    }
    current = path.join(current, part);
    if (create && !leaf) {
      try { await fs.mkdir(current); } catch (e) { if (e.code !== 'EEXIST') throw e; }
    }
    const info = await stat(current);
    check(!info || (!info.isSymbolicLink() && (leaf ? info.isFile() : info.isDirectory())), 'path', 'Unsafe file type or link');
  }
  return current;
}
export async function read(root, file) {
  const target = await locate(root, file);
  try { return await fs.readFile(target); }
  catch (e) { if (e.code !== 'ENOENT') throw e; return null; }
}
export async function digest(root, file) {
  const data = await read(root, file);
  return data === null ? 'ABSENT' : hash(data);
}
export async function baseline(root, scope, contract) {
  check(scope && Array.isArray(scope.files) && scope.files.length && new Set(scope.files).size === scope.files.length, 'files');
  for (const key of ['environment', 'fixtures']) check(typeof scope[key] === 'string' && scope[key].trim(), key);
  const entries = [];
  for (const file of [...scope.files].sort()) {
    check(typeof file === 'string' && !/^sdd\//i.test(file), 'files');
    entries.push([file, await digest(root, file)]);
  }
  return hash(JSON.stringify([scope.environment, scope.fixtures, contract, entries]));
}

// Patch rule lines only. Keep free text, comments and the original line endings.
export async function preview(root, input) {
  const file = 'sdd/specs/' + slug(input.module) + '.md';
  const raw = await read(root, file);
  const baseHash = raw === null ? 'ABSENT' : hash(raw);
  if (input.baseHash !== undefined) conflict(input.baseHash === baseHash, 'baseHash');
  const before = raw === null ? '# ' + input.module + '\n\n' : new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(raw);
  check(before.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0] === '# ' + input.module, 'module', 'Unmanaged document');
  check(!/^ {0,3}(?:```|~~~)/m.test(before), 'module', 'Review fenced examples manually');
  const old = new Map();
  for (const line of before.split(/\r?\n/)) {
    const id = line.match(/^([A-Z][A-Z0-9_]*-\d+) +\S/)?.[1];
    if (!id) continue;
    check(!old.has(id), 'module', 'Duplicate rule ID');
    old.set(id, line);
  }

  const patch = input.rules;
  check(patch && typeof patch === 'object' && !Array.isArray(patch) && Object.keys(patch).length, 'rules');
  let after = before;
  const changes = [];
  const newline = before.includes('\r\n') ? '\r\n' : '\n';
  for (const [id, value] of Object.entries(patch)) {
    check(/^[A-Z][A-Z0-9_]*-\d+$/.test(id) && (value === null || (typeof value === 'string' && value.trim() && !/[\r\n]/.test(value))), 'rules');
    const original = old.get(id) ?? null;
    const next = value === null ? null : id + ' ' + value.trim();
    if (original === next) continue;
    changes.push({ id, original, next });
    if (!original) after += (after.endsWith('\n') ? '' : newline) + next + newline;
    else after = after.replace(new RegExp('^' + id + ' +[^\\r\\n]*(\\r?\\n|$)', 'm'), (_, end) => next === null ? '' : next + end);
  }
  return { file, baseHash, nextHash: changes.length ? hash(after) : baseHash, changed: changes.length > 0, changes, after };
}

export async function apply(root, input) {
  const { file, baseHash, nextHash, changed, after } = await preview(root, input);
  conflict(baseHash === input.baseHash && nextHash === input.nextHash, 'preview');
  if (!changed) {
    conflict(await digest(root, file) === baseHash, 'baseHash');
    return { written: false, currentHash: baseHash, file };
  }
  const target = await locate(root, file, true);
  return replace(root, file, target, baseHash, nextHash, after);
}

export async function saveChange(root, change, body, baseHash) {
  const file = 'sdd/changes/' + slug(change) + '/SPEC.md';
  conflict(await digest(root, file) === baseHash, 'baseHash');
  const nextHash = hash(body);
  if (baseHash === nextHash) return { written:false, currentHash:baseHash, file };
  return replace(root, file, await locate(root, file, true), baseHash, nextHash, body);
}

export async function saveReport(root, change, report) {
  const body = JSON.stringify(report, null, 2) + '\n';
  const sha256 = hash(body);
  const file = 'sdd/changes/' + slug(change) + '/evidence/' + sha256 + '.json';
  const current = await digest(root, file);
  if (current !== sha256) {
    conflict(current === 'ABSENT', 'report');
    await replace(root, file, await locate(root, file, true), 'ABSENT', sha256, body);
  }
  return { evidence:file, sha256 };
}

async function replace(root, file, target, baseHash, nextHash, after) {
  const lock = target + '.lock';
  const tmp = target + '.' + randomUUID() + '.tmp';
  let handle, owned = false;
  try {
    try { handle = await fs.open(lock, 'wx'); }
    catch (e) { conflict(e.code !== 'EEXIST', 'lock'); throw e; }
    const original = await read(root, file);
    conflict((original === null ? 'ABSENT' : hash(original)) === baseHash, 'baseHash');
    const out = await fs.open(tmp, 'wx');
    owned = true;
    try { await out.writeFile(after); await out.sync(); } finally { await out.close(); }
    conflict(await digest(root, file) === baseHash && hash(await fs.readFile(tmp)) === nextHash, 'revision');
    await fs.rename(tmp, target);
    owned = false;
    if (await digest(root, file) !== nextHash) {
      if (original !== null) await fs.writeFile(target + '.' + randomUUID() + '.recovery', original, { flag:'wx' });
      conflict(false, 'after');
    }
    return { written: true, currentHash: nextHash, file };
  } finally {
    if (handle) {
      await handle.close();
      if (owned) await fs.unlink(tmp).catch(() => {});
      await fs.unlink(lock);
    }
  }
}
