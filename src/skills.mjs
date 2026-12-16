import * as fs from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname, relative, resolve, sep } from 'node:path';
import { randomUUID } from 'node:crypto';
import { commandsOnPath, persistentPath } from './command-path.mjs';
import { digest } from './markdown.mjs';
import { projectRoot } from './project-root.mjs';
import { buildInfo, version } from './package.mjs';
import { safe, write } from './files.mjs';
import { hosts as dirs, retiredSkills, skillBundle } from './skill-bundle.mjs';

const bundle = skillBundle(version);
const names = [...bundle.keys()];
const home = fs.realpathSync(homedir());
const guideStart = '<!-- light-sdd:start -->';
const guideEnd = '<!-- light-sdd:end -->';
const guide = [guideStart,
  'When asked for sdd-* workflows, read .agents/skills/<skill>/SKILL.md first.',
  'Clarify an unclear request with sdd-explore before any draft exists; it never writes files.',
  'Confirm the repository root. For sdd-new prepare only the requirements draft; for sdd-fix write bugfix, design and task drafts in one pass.',
  'Show sdd-status and wait for explicit review. Begin implementation on an explicit sdd-apply request, which validates and approves the drafts.',
  guideEnd].join('\n');

function target(host, name) {
  return join(dirs[host], 'skills', name);
}

function stat(file) {
  return fs.lstatSync(file, { throwIfNoEntry: false });
}

function snapshot(file) {
  safe(dirname(file) === '.' ? file : dirname(file));
  const entry = stat(file);
  if (!entry) return null;
  if (entry.isSymbolicLink()) return { link: fs.readlinkSync(file) };
  if (!entry.isFile()) throw Error('非普通文件：' + file);
  return { bytes: fs.readFileSync(file).toString('base64') };
}

function apply(file, data) {
  const current = snapshot(file);
  if (data === null) {
    if (current) fs.unlinkSync(file);
  } else if (data.link !== undefined) {
    fs.mkdirSync(dirname(file), { recursive: true });
    fs.symlinkSync(data.link, file, 'dir');
  } else {
    write(file, Buffer.from(data.bytes, 'base64'), !current);
  }
}

function stateFile(root, scope) {
  return join('.light-sdd', 'skills', scope + '-' + digest(root) + '.json');
}

function load(file) {
  return fs.existsSync(safe(file)) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

function transaction(file, state, plans) {
  const root = state.root;
  const id = randomUUID();
  const journal = join(home, '.light-sdd', 'recovery', id + '.json');
  const done = [];
  const operation = { root, plans, status: 'pending', applied: 0 };

  // Keep the previous manifest until every write has been verified.
  function saveJournal() {
    process.chdir(home);
    write(journal, JSON.stringify(operation, null, 2));
    process.chdir(root);
  }

  try {
    saveJournal();
    for (const item of plans) {
      if (JSON.stringify(snapshot(item.file)) !== JSON.stringify(item.before))
        throw Error('写入期间目标发生变化：' + item.file);
      apply(item.file, item.after);
      done.push(item);
      if (JSON.stringify(snapshot(item.file)) !== JSON.stringify(item.after))
        throw Error('写入后校验失败：' + item.file);
      operation.applied = done.length;
      saveJournal();
    }
    process.chdir(home);
    write(file, JSON.stringify({ ...state, lastOperation: id }, null, 2));
  } catch (error) {
    process.chdir(root);
    const unresolved = [];
    for (const item of done.reverse()) {
      try {
        if (JSON.stringify(snapshot(item.file)) !== JSON.stringify(item.after)) unresolved.push(item.file);
        else apply(item.file, item.before);
      } catch {
        unresolved.push(item.file);
      }
    }
    operation.status = unresolved.length ? 'recovery-required' : 'rolled-back';
    operation.unresolved = unresolved;
    saveJournal();
    throw Object.assign(Error(error.message + ' 恢复记录：' + journal), { exitCode: unresolved.length ? 4 : 1 });
  } finally {
    process.chdir(root);
  }
  operation.status = 'committed';
  saveJournal();
  const dirs = new Set();
  for (const item of plans) {
    if (item.after || item.before?.bytes === undefined || item.file === 'AGENTS.md') continue;
    let dir = dirname(item.file);
    while (dir.split(sep).length >= 3) {
      dirs.add(dir);
      dir = dirname(dir);
    }
  }
  for (const dir of [...dirs].sort((a, b) => b.length - a.length)) {
    if (fs.readdirSync(safe(dir)).length === 0) fs.rmdirSync(dir);
  }
}

function supportsLinks(root) {
  const dir = fs.mkdtempSync(join(root, '.light-sdd-probe-'));
  const link = join(dir, 'test');
  try {
    fs.symlinkSync('.', link, 'dir');
    return true;
  } catch {
    return false;
  } finally {
    if (stat(link)) fs.unlinkSync(link);
    fs.rmdirSync(dir);
  }
}

export function manageSkills(options) {
  const { scope, project, hosts, dry, action } = options;
  const root = project ?? home;
  const file = stateFile(root, scope);
  process.chdir(home);
  const lock = safe(file + '.lock');
  if (project && !relative(home, project)) throw Error('请使用 setup 管理用户主目录');
  if (!dry) {
    fs.mkdirSync(dirname(lock), { recursive: true });
    try {
      fs.mkdirSync(lock);
    } catch {
      throw Object.assign(Error('操作锁存在，请检查未完成的恢复记录：' + resolve(lock)), { exitCode: 4 });
    }
  }
  try {
    const previous = load(file);
    const state = previous ?? { schemaVersion: 1, root, scope, hosts: [], files: {} };
    if (state.schemaVersion !== 1 || state.root !== root || state.scope !== scope)
      throw Error('安装记录路径或版本不匹配');
    const original = JSON.stringify(state);
    const remove = action === 'uninstall';
    const install = action === 'init' || action === 'setup';
    const user = project && load(stateFile(home, 'user'));
    if (install && !options.local && user && hosts.some(host => user.hosts.includes(host) && !state.hosts.includes(host)))
      throw Error('已配置用户级 Skill，可直接使用。独立部署请指定 --local');
    console.log((dry ? '预览 ' : '') + scope + ' ' + root);
    process.chdir(root);
    const plans = [];
    const conflicts = [];
    const linkedHosts = new Set();
    const requested = !install && !options.host ? state.hosts : hosts;
    const selected = requested.filter(host => install || state.hosts.includes(host));
    if (!selected.length) return console.log('没有对应的受管入口');
    const remaining = remove ? state.hosts.filter(host => !selected.includes(host))
      : [...new Set([...state.hosts, ...selected])];
    const linkPossible = !remove && !options.copy && selected.some(host => host !== 'codex')
      && (dry || supportsLinks(root));
    const record = state.files;
    for (const file of Object.keys(record)) {
      const parts = file.split(sep);
      if (!Object.values(dirs).includes(parts[0]) || parts[1] !== 'skills' ||
          !/^sdd-[a-z-]+$/.test(parts[2]) || parts.includes('..') || relative(root, resolve(file)) !== file)
        throw Error('安装记录越界：' + file);
    }
    const tracked = Object.keys(record).map(file => file.split(sep)[2]);

    function plan(file, before, after) {
      if (JSON.stringify(before) !== JSON.stringify(after)) plans.push({ file, before, after });
    }

    function syncDirectory(dir, files, retiring = false) {
      const retired = Object.keys(record).filter(file => file.startsWith(dir + sep))
        .map(file => relative(dir, file));
      if (retiring) {
        safe(dirname(dir));
        const entry = stat(dir);
        if (entry && !entry.isDirectory()) {
          conflicts.push(dir);
          return;
        }
        retired.push('SKILL.md');
      }
      for (const child of new Set([...files.keys(), ...retired])) {
        const file = join(dir, child);
        const old = snapshot(file);
        const body = files.get(child);
        const next = body ? { bytes: body.toString('base64') } : null;
        const owned = record[file]?.hash;
        if (old && (old.link !== undefined || !owned ||
            (digest(Buffer.from(old.bytes, 'base64')) !== owned && old.bytes !== next?.bytes))) {
          if (!owned && options.adopt && old.bytes !== undefined && old.bytes === next?.bytes) {
            console.log('认领', file);
          } else {
            conflicts.push(file);
            continue;
          }
        }
        plan(file, old, next);
        if (body) record[file] = { hash: digest(body), version };
        else delete record[file];
      }
    }

    for (const name of new Set([...names, ...tracked, ...retiredSkills])) {
      const files = bundle.get(name);
      const deleting = remove || !files;
      const retiring = retiredSkills.includes(name);
      const shared = target('codex', name);
      if (!deleting) syncDirectory(shared, files);
      let keep = !!files && remaining.length > 0;
      for (const host of ['claude', 'qoder']) {
        const dir = target(host, name);
        const link = relative(dirname(dir), shared);
        if (!selected.includes(host)) {
          if (record[dir]?.link) {
            keep = true;
            if (retiring && !remove) {
              conflicts.push(dir);
              linkedHosts.add(host);
            }
          }
          continue;
        }
        safe(dirname(dir));
        const entry = stat(dir);
        if (entry?.isSymbolicLink()) {
          const old = snapshot(dir);
          if (old.link !== link || record[dir]?.link !== link) {
            conflicts.push(dir);
            keep = true;
          } else if (deleting) {
            plan(dir, old, null);
            delete record[dir];
          }
        } else if (entry && record[dir]) {
          conflicts.push(dir);
          keep = true;
        } else if (deleting) {
          delete record[dir];
          syncDirectory(dir, new Map(), retiring);
        } else if (entry || record[join(dir, 'SKILL.md')] || !linkPossible) {
          delete record[dir];
          syncDirectory(dir, files);
        } else {
          plan(dir, null, { link });
          record[dir] = { link };
        }
      }
      if (deleting && !keep) syncDirectory(shared, new Map(), retiring);
    }

    if (options.guide || (remove && !remaining.length && state.guide)) {
      const path = 'AGENTS.md';
      const old = snapshot(path);
      const text = old ? Buffer.from(old.bytes, 'base64').toString('utf8') : '';
      const content = body => ({ bytes: Buffer.from(body).toString('base64') });
      if (state.guide) {
        if (!text.includes(state.guide.block)) conflicts.push(path);
        else if (remove) {
          const body = text.replace(state.guide.block, '');
          plan(path, old, body || state.guide.existed ? content(body) : null);
          delete state.guide;
        }
      } else if (text.includes(guideStart) || text.includes(guideEnd)) conflicts.push(path);
      else {
        const block = (text ? '\n\n' : '') + guide + '\n';
        state.guide = { block, existed: !!old };
        plan(path, old, content(text + block));
      }
    }
    for (const { file, after } of plans)
      console.log(after === null ? '移除' : after.link ? '链接' : '写入', file, after?.link ?? '');
    if (conflicts.length) {
      console.error('保留冲突文件：' + conflicts.join(', '));
      if (linkedHosts.size) {
        console.error('旧 Skill 仍被 ' + [...linkedHosts].join(', ') + ' 链接，请刷新同一作用域的全部宿主：sdd update --skills --scope ' + scope);
      }
      process.exitCode = 3;
      if (!remove) {
        if (!dry) {
          process.chdir(home);
          const candidate = join('.light-sdd', 'recovery', randomUUID());
          for (const name of names) {
            if (conflicts.some(file => file.split(/[\\/]/).includes(name)))
              for (const [file, body] of bundle.get(name)) write(join(candidate, name, file), body, true);
          }
          if (fs.existsSync(candidate)) console.error('新版候选：' + resolve(candidate));
        }
        return;
      }
    }
    state.hosts = remaining;
    if (remove && remaining.length) console.log('保留共享目录，仍在使用：' + remaining.join(', '));
    if (!dry && (plans.length || original !== JSON.stringify(state))) transaction(file, state, plans);
    if (!dry && !remove) console.log('请在宿主技能列表中确认 sdd-new。Codex 可使用 $sdd-new。');
  } finally {
    process.chdir(home);
    if (!dry) fs.rmdirSync(lock);
  }
}

export function diagnose(options, hosts) {
  let project;
  let issue;
  try {
    project = projectRoot(options.project);
  } catch (error) {
    issue = error.message;
  }
  const entries = [];
  const locks = [];
  for (const root of new Set([home, project].filter(Boolean))) {
    const scope = root === home ? 'user' : 'project';
    const manifest = join(home, stateFile(root, scope));
    const state = fs.existsSync(manifest) ? JSON.parse(fs.readFileSync(manifest, 'utf8')) : null;
    if (fs.existsSync(manifest + '.lock')) locks.push(manifest + '.lock');
    for (const host of hosts) {
      for (const name of [...names, ...retiredSkills]) {
        const dir = join(root, target(host, name));
        const retired = retiredSkills.includes(name);
        if (retired && !stat(dir)) continue;
        const file = join(dir, 'SKILL.md');
        const info = { host, name, scope, file };
        if (retired) info.retired = true;
        try {
          info.real = fs.realpathSync(file);
          info.kind = stat(dir).isSymbolicLink() ? 'link' : host === 'codex' ? 'direct' : 'copy';
          const body = fs.readFileSync(file);
          info.version = body.toString('utf8').match(/^  version: "([^"]+)"/m)?.[1] ?? 'unknown';
          info.hash = digest(body);
          info.current = !retired && info.hash === digest(bundle.get(name).get('SKILL.md'));
          const key = relative(root, info.real);
          info.managed = !!state?.files[key];
          info.modified = info.managed && state.files[key].hash !== info.hash;
        } catch (error) {
          info.kind = stat(dir)?.isSymbolicLink() ? 'broken' : 'missing';
          info.error = error.code;
        }
        entries.push(info);
      }
    }
  }
  const paths = commandsOnPath('sdd');
  let userPath;
  try { userPath = persistentPath(); } catch (error) { userPath = error.message; }
  const duplicates = [];
  for (const host of hosts) {
    for (const name of names) {
      const matches = entries.filter(item => item.host === host && item.hash && item.name === name);
      if (matches.length > 1) duplicates.push({ host, name, differs: matches[0].hash !== matches[1].hash });
    }
  }
  const report = { cli: process.argv[1], build: buildInfo(), paths, userPath, project, issue, entries, duplicates, locks, session: 'unknown' };
  if (locks.length) process.exitCode = 4;
  else if (duplicates.some(item => item.differs)) process.exitCode = 3;
  else if (issue && options.project !== undefined) process.exitCode = 2;
  if (options.json) return console.log(JSON.stringify(report, null, 2));
  console.log(report.build, report.cli, '\nPATH:', paths.join(', ') || '未找到 sdd');
  if (userPath) console.log('持久用户 PATH：' + (Array.isArray(userPath) ? userPath.join(';') : userPath));
  console.log('项目：' + (project ?? issue));
  for (const lock of locks) console.log('检查运行中的操作和恢复记录：' + lock);
  for (const entry of duplicates) console.log('跨范围同名：', entry.host, entry.name, entry.differs ? '内容冲突' : '内容一致');
  for (const entry of entries) console.log(entry.kind, entry.file, entry.version ?? '', entry.real ?? '',
    entry.modified ? '本地已修改' : entry.version && !entry.current ? '与当前包不同' : '',
    entry.retired ? '旧内部入口，待迁移' : '');
  console.log('宿主会话：未知，请在技能列表确认。缺少入口时运行 sdd setup --host codex 或 sdd init。');
}
