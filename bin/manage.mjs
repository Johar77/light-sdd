import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID, createHash } from 'node:crypto';
import pkg from '../package.json' with { type:'json' };

const source = fileURLToPath(new URL('../skills/light-sdd/',import.meta.url));
const marker = 'light-sdd.install.json';
const hosts = { codex:'.agents', claude:'.claude' };

async function stat(file) {
  try { return await fs.lstat(file); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
}

async function directory(root, parts, create=false) {
  let dir = root;
  for (const name of parts) {
    dir = path.join(dir,name);
    if (create) {
      try { await fs.mkdir(dir); } catch (e) { if (e.code !== 'EEXIST') throw e; }
    }
    const item = await stat(dir);
    if (item && (!item.isDirectory() || item.isSymbolicLink())) throw Error('Unsafe directory: '+dir);
  }
  return dir;
}

async function snapshot(dir) {
  const item = await stat(dir);
  if (!item) return null;
  if (!item.isDirectory() || item.isSymbolicLink()) throw Error('Refusing linked or non-directory target');
  const digest=createHash('sha256');
  let meta;
  async function visit(base) {
    for (const name of (await fs.readdir(path.join(dir,base))).sort()) {
      const rel=base ? base+'/'+name : name;
      const file=path.join(dir,rel);
      const entry=await fs.lstat(file);
      if (entry.isDirectory() && !entry.isSymbolicLink()) { await visit(rel); continue; }
      if (!entry.isFile() || entry.isSymbolicLink()) throw Error('Refusing link or special file: '+rel);
      const bytes=await fs.readFile(file);
      if (rel===marker) {
        try { meta=JSON.parse(bytes); } catch { throw Error('Corrupt installation metadata'); }
      } else digest.update(JSON.stringify([rel,bytes.length])).update(bytes);
    }
  }
  await visit('');
  const sha256=digest.digest('hex');
  return {sha256,version:meta?.version??null,managed:meta?.name===pkg.name,healthy:meta?.name===pkg.name && meta.sha256===sha256};
}

export async function manage(mode, args) {
  if (!['install','upgrade','uninstall','doctor','rollback'].includes(mode)) throw Error('Unknown command: '+mode);
  const host=args['--host'];
  if (!Object.hasOwn(hosts,host)) throw Error('Select --host codex or --host claude');
  const root=await fs.realpath(args['--project'] || process.cwd());
  if (!(await fs.stat(root)).isDirectory()) throw Error('Project must be a directory');
  const parent=[hosts[host],'skills'];
  const target=await directory(root,[...parent,'light-sdd']);
  const area=['.light-sdd',host];
  const history=await directory(root,[...area,'backups']);
  const old=await snapshot(target);
  const current=await snapshot(source);
  const result={host,target,available:pkg.version,installed:old?.version??null,
    sha256:old?.sha256??null,healthy:!!old?.healthy,upToDate:old?.version===pkg.version && old?.sha256===current.sha256 && old.healthy};
  const backupId=/^[a-f0-9]{64}-[a-f0-9]{8}$/;
  if (mode==='doctor') {
    const backups=await stat(history) ? (await fs.readdir(history)).filter(id=>backupId.test(id)) : [];
    return {...result,backups};
  }
  const expected=args['--expect'];
  if (expected && old?.sha256!==expected) throw Error('Target changed since preview');
  if (old && !old.managed) throw Error('Unmanaged target. Preserve it separately before installation');
  if (old && !old.healthy && !expected) throw Error('Modified target. Run doctor and review before passing --expect SHA256');
  if (mode==='upgrade' && !old) throw Error('Not installed. Use install');
  if (mode==='install' && old && !result.upToDate) throw Error('Already installed. Use upgrade');
  let incoming=source;
  let wanted=current.sha256;
  let version=pkg.version;
  if (mode==='rollback') {
    const id=args['--backup'];
    if (!backupId.test(id??'')) throw Error('Use --backup ID from doctor');
    incoming=await directory(root,[...area,'backups',id]);
    const saved=await snapshot(incoming);
    if (!saved?.managed || saved.sha256!==id.slice(0,64)) throw Error('Missing or altered backup');
    wanted=saved.sha256;
    version=saved.version;
  }
  const unchanged=mode==='uninstall' ? !old : mode==='rollback' ? old?.sha256===wanted && old?.version===version : result.upToDate;
  const plan={...result,action:unchanged?'noop':mode,changed:false};
  if (args['--dry-run'] || unchanged) return plan;

  const work=await directory(root,area,true);
  const lock=path.join(work,'install.lock');
  const handle=await fs.open(lock,'wx');
  const stage=path.join(work,'stage-'+randomUUID());
  const backup=old ? old.sha256+'-'+randomUUID().slice(0,8) : null;
  let displaced=false,placed=false,owned=false;
  try {
    await directory(root,parent,true);
    await directory(root,[...area,'backups'],true);
    if (mode!=='uninstall') {
      await fs.mkdir(stage);
      owned=true;
      await fs.cp(incoming,stage,{recursive:true,errorOnExist:true,force:false});
      if (mode!=='rollback') await fs.writeFile(path.join(stage,marker),JSON.stringify({name:pkg.name,version:pkg.version,sha256:wanted})+'\n',{flag:'wx'});
      if ((await snapshot(stage)).sha256!==wanted) throw Error('Staging verification failed');
    }
    const now=await snapshot(await directory(root,[...parent,'light-sdd']));
    if (JSON.stringify(now)!==JSON.stringify(old)) throw Error('Target changed during installation');
    if (old) {
      const previous=path.join(history,backup);
      if (await stat(previous)) throw Error('Backup collision');
      await fs.rename(target,previous);
      displaced=true;
      if ((await snapshot(previous)).sha256!==old.sha256) throw Error('Target changed during backup');
    }
    if (mode!=='uninstall') {
      await fs.rename(stage,target);
      placed=true;
      owned=false;
    }
    const after=await snapshot(target);
    if (mode!=='uninstall' && after?.sha256!==wanted) throw Error('Installation verification failed');
    return {...plan,installed:after?.version??null,healthy:!!after?.healthy,sha256:after?.sha256??null,
      upToDate:after?.version===pkg.version && after?.sha256===current.sha256 && after.healthy,backup,changed:true};
  } catch(error) {
    if (placed) await fs.rename(target,stage);
    if (displaced && !await stat(target)) await fs.rename(path.join(history,backup),target);
    throw error;
  } finally {
    await handle.close();
    await fs.unlink(lock);
    if (owned) await fs.rm(stage,{recursive:true,force:true});
  }
}
