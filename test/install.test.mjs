import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
async function fixture(t,host='codex') {
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'light-release-'));
  t.after(()=>fs.rm(temp,{recursive:true,force:true}));
  const project=path.join(temp,'项目 A');
  await fs.mkdir(project);
  const invoke=(command,args=[],exit=0,from=root)=>{
    const r=spawnSync(process.execPath,[path.join(from,'bin/light-sdd.mjs'),command,'--host',host,'--project',project,...args],{encoding:'utf8',cwd:temp});
    assert.equal(r.status,exit,r.stdout+r.stderr);
    return JSON.parse(r.stdout||r.stderr);
  };
  return {temp,project,invoke};
}

for (const host of ['codex','claude']) test('isolated install, upgrade and rollback '+host,async t=>{
  const {temp,project,invoke}=await fixture(t,host);
  assert.equal(invoke('install',['--dry-run']).changed,false);
  assert.deepEqual(await fs.readdir(project),[]);
  const previous=path.join(temp,'previous');
  for (const name of ['bin','skills','package.json']) await fs.cp(path.join(root,name),path.join(previous,name),{recursive:true});
  const pkg=JSON.parse(await fs.readFile(path.join(previous,'package.json'),'utf8'));
  pkg.version='0.0.1';
  await fs.writeFile(path.join(previous,'package.json'),JSON.stringify(pkg));
  await fs.appendFile(path.join(previous,'skills/light-sdd/SKILL.md'),'\nold build\n');
  const old=invoke('install',[],0,previous);
  assert.equal(old.installed,'0.0.1');
  await fs.mkdir(path.join(project,'sdd'));
  const data=path.join(project,'sdd/keep.md');
  await fs.writeFile(data,'user content');
  assert.equal(invoke('doctor').upToDate,false);
  const upgraded=invoke('upgrade');
  assert.ok(upgraded.healthy && upgraded.upToDate);
  assert.equal(invoke('upgrade').action,'noop');
  assert.equal(invoke('rollback',['--backup',upgraded.backup]).sha256,old.sha256);
  assert.equal(invoke('doctor').installed,'0.0.1');
  const removed=invoke('uninstall');
  assert.ok(removed.backup);
  assert.equal(invoke('doctor',[],3).installed,null);
  assert.equal(invoke('rollback',['--backup',removed.backup]).installed,'0.0.1');
  assert.equal(await fs.readFile(data,'utf8'),'user content');
});

test('conflicts, revisions and unmanaged content',async t=>{
  const {invoke}=await fixture(t);
  const {target}=invoke('install');
  const custom=path.join(target,'notes.txt');
  await fs.writeFile(custom,'keep');
  const local=invoke('doctor',[],3);
  invoke('upgrade',[],2);
  invoke('upgrade',['--expect','stale'],2);
  assert.equal(await fs.readFile(custom,'utf8'),'keep');
  const {backup}=invoke('upgrade',['--expect',local.sha256]);
  invoke('rollback',['--backup',backup]);
  assert.equal(await fs.readFile(custom,'utf8'),'keep');
  await fs.unlink(path.join(target,'light-sdd.install.json'));
  invoke('uninstall',['--expect',local.sha256],2);
  assert.equal(await fs.readFile(custom,'utf8'),'keep');
});

test('reject linked parent and invalid backup',async t=>{
  const {invoke,project,temp}=await fixture(t);
  invoke('rollback',['--backup','../other'],2);
  const external=path.join(temp,'other');
  await fs.mkdir(external);
  await fs.symlink(external,path.join(project,'.agents'),process.platform==='win32'?'junction':'dir');
  invoke('install',[],2);
  assert.deepEqual(await fs.readdir(external),[]);
});
