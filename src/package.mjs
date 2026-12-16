import * as fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { delimiter, dirname, isAbsolute, join, resolve, relative } from 'node:path';
import { tmpdir, homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { digest } from './markdown.mjs';
import { addPath, removePath, binDir, commandsOnPath } from './command-path.mjs';
import { skillBundle } from './skill-bundle.mjs';

const here = fileURLToPath(new URL('../', import.meta.url));
const windows = process.platform === 'win32';
const readManifest = dir => JSON.parse(fs.readFileSync(join(dir, 'package.json'), 'utf8'));
const manifest = readManifest(here);
export const version = manifest.version;

function fingerprint(dir) {
  const files = ['package.json', 'install-skills.mjs'];
  for (const folder of ['bin', 'src', 'skills', 'templates']) {
    for (const item of fs.readdirSync(join(dir, folder), { recursive: true, withFileTypes: true })) {
      if (item.isFile()) files.push(relative(dir, join(item.parentPath, item.name)));
    }
  }
  return digest(files.sort().map(file => file + digest(fs.readFileSync(join(dir, file)))).join('\n'));
}

export function buildInfo() {
  return 'light-sdd ' + version + ' ' + fingerprint(here).slice(0, 12);
}

function run(exe, args, cwd) {
  const result = spawnSync(exe, args, { cwd, encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(result.stderr || result.stdout || '执行失败：' + exe);
  return result.stdout.trim();
}

function npm(cwd, ...args) {
  args.push('--ignore-scripts', '--no-audit', '--no-fund', '--offline', '--engine-strict');
  if (!windows) return run('npm', args, cwd);
  const dirs = [dirname(process.execPath), ...process.env.PATH.split(delimiter)];
  const cli = dirs.filter(isAbsolute).map(dir => join(dir, 'node_modules/npm/bin/npm-cli.js'))
    .find(file => fs.existsSync(file));
  if (!cli) throw Error('找不到 npm-cli.js');
  return run(process.execPath, [cli, ...args], cwd);
}

function pack(dir, dest) {
  if (readManifest(dir).name !== 'light-sdd') throw Error('请选择 Light SDD 源码目录');
  fs.mkdirSync(dest, { recursive: true });
  npm(dir, 'pack', '--silent', '--pack-destination', dest);
  const files = fs.readdirSync(dest);
  if (files.length !== 1 || !files[0].endsWith('.tgz')) throw Error('打包失败');
  return join(dest, files[0]);
}

function packageRoot(prefix) {
  return join(prefix, windows ? '' : 'lib', 'node_modules', 'light-sdd');
}

function verify(prefix, cwd, legacy = false) {
  const dir = packageRoot(prefix);
  const pkg = readManifest(dir);
  if (pkg.name !== 'light-sdd') throw Error('安装包名称错误');
  if (!pkg.version || Object.keys(pkg.bin ?? {}).some(name => !Object.hasOwn(manifest.bin, name)))
    throw Error('安装包版本或命令清单无效');
  if (!legacy) skillBundle(pkg.version, join(dir, 'skills'));
  for (const name of Object.keys(manifest.bin)) {
    if (legacy && !pkg.bin?.[name] && (name === 'sdd' || name === 'sdd-apply')) continue;
    const shim = windows ? join(prefix, name + '.cmd') : join(prefix, 'bin', name);
    if (pkg.bin?.[name] !== manifest.bin[name] || !fs.existsSync(shim)) throw Error('入口错误：' + name);
    const entry = join(dir, pkg.bin[name]);
    const ownsShim = windows
      ? ['', '.cmd', '.ps1'].every(ext => fs.readFileSync(join(prefix, name + ext), 'utf8')
        .replaceAll('\\', '/').includes('node_modules/light-sdd/' + pkg.bin[name]))
      : fs.realpathSync(shim) === fs.realpathSync(entry);
    if (!ownsShim) throw Error('命令归属冲突：' + shim);
    run(process.execPath, [entry, '--help'], cwd);
  }
  return fingerprint(dir);
}

export function bootstrap(requested, dry, persist) {
  if (requested === '') throw Error('--prefix 需要安装目录');
  if (persist && (!windows || !requested || requested.includes(';')))
    throw Error('--add-path 需要指定独立的 Windows --prefix');
  let prefix = requested ? resolve(requested) : npm(here, 'prefix', '-g');
  let entry;
  try {
    entry = fs.lstatSync(packageRoot(prefix), { throwIfNoEntry: false });
    if (entry?.isSymbolicLink()) throw Error('安装位置是链接');
  } catch (error) {
    if (requested || !windows) throw error;
    console.warn('默认 npm 安装位置不可用：' + error.message);
    prefix = join(process.env.LOCALAPPDATA, 'light-sdd');
    entry = fs.lstatSync(packageRoot(prefix), { throwIfNoEntry: false });
    if (entry?.isSymbolicLink()) throw Error('安装位置是链接：' + prefix);
  }
  const installed = packageRoot(prefix);
  const existing = entry && readManifest(installed);
  if (existing && existing.name !== 'light-sdd') throw Error('安装目录已被占用');
  const bin = binDir(prefix);
  for (const name of Object.keys(manifest.bin)) {
    const others = commandsOnPath(name).filter(file => relative(bin, dirname(file)));
    if (others.length) throw Error('PATH 中已有其他同名命令：' + others.join(', '));
    if (existing?.bin?.[name]) continue;
    for (const suffix of windows ? ['', '.cmd', '.ps1'] : ['']) {
      const file = join(bin, name + suffix);
      if (fs.lstatSync(file, { throwIfNoEntry: false })) throw Error('命令已存在：' + file);
    }
  }
  deploy(prefix, here, dry, !!existing, persist);
  if (!dry) {
    console.log('命令目录：' + bin);
    if (!commandsOnPath('sdd').length)
      console.log('当前 PATH 尚未包含此目录。可直接运行：' + join(bin, windows ? 'sdd.cmd' : 'sdd'));
    console.log('运行 sdd setup --host codex 接入 Skill。');
  }
}

export function maintain(from, dry) {
  const prefix = resolve(here, windows ? '../..' : '../../..');
  const installed = packageRoot(prefix);
  if (resolve(here) !== installed || fs.lstatSync(installed).isSymbolicLink())
    throw Error('请通过 npm 全局安装的 sdd 运行维护命令');
  deploy(prefix, from, dry, true);
}

function deploy(prefix, from, dry, existing, persist = false) {
  const installed = packageRoot(prefix);
  const source = from && resolve(from);
  console.log(from ? '更新来源：' + source : '卸载 CLI，保留项目和 Skill', '\n安装前缀：' + prefix);
  if (persist) console.log('用户 PATH 目标：' + prefix);
  const temp = fs.mkdtempSync(join(tmpdir(), 'light-sdd-deploy-'));
  const id = digest(prefix);
  const store = join(homedir(), '.light-sdd', 'installs');
  const lock = join(store, id + '.lock');
  const record = join(store, id + '.json');
  const install = (dest, archive) => npm(temp, 'install', '-g', '--prefix', dest, archive);
  let locked = false;
  try {
    if (!dry) {
      fs.mkdirSync(store, { recursive: true });
      if (!fs.mkdirSync(lock, { recursive: true }))
        throw Object.assign(Error('安装锁存在，请检查恢复记录：' + record), { exitCode: 4 });
      locked = true;
    }
    if (existing !== fs.existsSync(installed)) throw Error('安装目录已变化，请重新检查：' + installed);
    const old = existing ? verify(prefix, temp, true) : null;
    const previous = existing ? readManifest(installed).version : null;
    const last = fs.existsSync(record) ? JSON.parse(fs.readFileSync(record, 'utf8')) : null;
    let ownsPath = last?.prefix === prefix && last.ownsPath === true;
    if (dry && !from) {
      console.log('移除命令：' + Object.keys(manifest.bin).join(', '));
      if (ownsPath) console.log('检查并清理专用 PATH 项：' + prefix);
      return;
    }
    let archive, expected, next;
    if (from) {
      if (fs.statSync(source).isDirectory()) archive = pack(source, join(temp, 'new'));
      else {
        if (!source.endsWith('.tgz')) throw Error('需要源码目录或 tgz 安装包');
        archive = join(temp, 'candidate.tgz');
        fs.copyFileSync(source, archive);
      }
      const stage = join(temp, 'stage');
      install(stage, archive);
      expected = verify(stage, temp);
      next = readManifest(packageRoot(stage)).version;
      console.log((previous ?? '首次安装') + ' → ' + next);
      if (expected === old) {
        if (!dry && persist && !ownsPath && addPath(prefix))
          fs.writeFileSync(record, JSON.stringify({ ...last, prefix, ownsPath: true }, null, 2));
        return console.log('内容相同，跳过更新');
      }
      if (previous && next.localeCompare(previous, 'en', { numeric: true }) < 0) throw Error('拒绝自动降级');
      run('git', ['init', '-q'], temp);
      run(process.execPath, [join(packageRoot(stage), 'bin/sdd-new.mjs'), 'install-check'], temp);
      if (!fs.existsSync(join(temp, 'sdd/changes/install-check/requirements.md')))
        throw Error('安装包未能创建需求首稿');
      if (dry) return;
    }
    const backup = existing ? pack(installed, fs.mkdtempSync(join(store, 'backup-'))) : null;
    if (backup) {
      const restoreTest = join(temp, 'restore-test');
      install(restoreTest, backup);
      if (verify(restoreTest, temp, true) !== old) throw Error('备份与当前安装不一致：' + backup);
    }
    const save = status => fs.writeFileSync(record, JSON.stringify({
      schemaVersion: 1, prefix, previous, next, old, expected, backup, source, status, ownsPath
    }, null, 2));
    save('pending');
    try {
      if (from) {
        install(prefix, archive);
        if (verify(prefix, temp) !== expected) throw Error('更新后内容校验失败');
        if (persist && addPath(prefix)) ownsPath = true;
      } else {
        npm(temp, 'uninstall', '-g', '--prefix', prefix, 'light-sdd');
        if (fs.existsSync(installed)) throw Error('卸载后仍存在安装目录');
        for (const name of Object.keys(manifest.bin)) {
          if (fs.existsSync(join(binDir(prefix), name + (windows ? '.cmd' : ''))))
            throw Error('命令未移除：' + name);
        }
        if (ownsPath) removePath(prefix);
        ownsPath = false;
      }
      save(from ? 'updated' : 'removed');
      console.log(from ? '已安装 CLI ' + next + '，请检查各作用域 Skill 版本' : '已卸载 Light SDD CLI');
      if (backup) console.log('恢复包：' + backup);
      if (!from) {
        const others = commandsOnPath('sdd');
        if (others.length) console.log('PATH 仍有其他安装：' + others.join(', '));
      }
    } catch (error) {
      try {
        if (backup) {
          install(prefix, backup);
          if (verify(prefix, temp, true) !== old) throw Error('旧版校验失败');
        } else {
          npm(temp, 'uninstall', '-g', '--prefix', prefix, 'light-sdd');
        }
        save('restored');
      } catch (restoreError) {
        const hint = backup ? 'npm install -g --offline --ignore-scripts --prefix "' + prefix + '" "' + backup + '"'
          : '请检查安装记录：' + record;
        throw Object.assign(Error(restoreError.message + '\n' + hint), { exitCode: 4 });
      }
      throw Error(error.message + ' 已回滚');
    }
  } finally {
    if (locked) fs.rmdirSync(lock);
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
