import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';

const cli=fileURLToPath(new URL('../skills/light-sdd/scripts/check.mjs',import.meta.url));
const facts={kind:'feature',risk:'normal',complex:true,resume:true,trivial:false,unclear:false,decision:false,ruleChange:true};
const change='search';
const body='# Search\nChange: search\nState: draft\nSource: self\nRequired: AC1,AC2\n## 验收条件\n- AC1 忽略大小写\n- AC2 空查询\n## 验收索引\n';
const scope={files:['search.mjs','search.test.mjs'],environment:'local',fixtures:'sample'};
async function fixture(t) {
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'sdd-e2e-'));
  t.after(()=>fs.rm(root,{force:true,recursive:true}));
  const env={...process.env};
  delete env.NODE_TEST_CONTEXT;
  const call=(mode,input,code=0)=>{
    const r=spawnSync(process.execPath,[cli,mode],{env,input:JSON.stringify(input),cwd:root,encoding:'utf8',timeout:20000});
    assert.equal(r.status,code,mode+' '+r.stdout+r.stderr);
    return JSON.parse(r.stdout||r.stderr);
  };
  const write=(file,data)=>fs.writeFile(path.join(root,file),data);
  const created=call('create',{change,body});
  const request={change,facts,scope,baseHash:created.currentHash,tests:['search.test.mjs']};
  await write('search.mjs','export const search=(items,q)=>items.filter(x=>x.toLowerCase().includes(q.toLowerCase()))');
  const suite=`import test from 'node:test';
    import assert from 'node:assert/strict';
    import {search} from './search.mjs';
    test('[AC1] partial',()=>assert.deepEqual(search(['Ab','bc'],'a'),['Ab']));
    test('[AC2] empty',()=>assert.deepEqual(search(['Ab'],'') ,['Ab']));`;
  await write('search.test.mjs',suite);
  return {root,call,write,request,suite};
}

test('real node:test → reviewable batch → second lock → resume from another process → drift',async t=>{
  const {root,call,request,write}=await fixture(t);
  const collected=call('collect',request,3);
  assert.equal(collected.state,'sync_pending');
  const patches=[{module:'search',rules:{'SEARCH-01':'忽略大小写'}},{module:'list',rules:{'LIST-01':'空查询保留列表'}}];
  const input={change,baseHash:collected.currentHash,patches};
  const {revision}=call('batch-preview',input);
  call('batch-apply',{...input,revision:'stale'},4);
  await fs.mkdir(path.join(root,'sdd/specs'));
  const lock='sdd/specs/list.md.lock';
  await write(lock,'other');
  const partial=call('batch-apply',{...input,revision},3);
  assert.deepEqual(partial.batch.completed,['search']);
  assert.deepEqual(call('inspect',{change},3).batch.remaining,['list']);
  const first=path.join(root,'sdd/specs/search.md');
  const time=(await fs.stat(first)).mtimeMs;
  await fs.unlink(path.join(root,lock));
  assert.equal(call('batch-resume',{change,baseHash:partial.currentHash}).state,'done');
  assert.equal((await fs.stat(first)).mtimeMs,time);
  const done=call('inspect',{change});
  assert.equal(done.state,'done');
  await fs.appendFile(first,'人工修订\n');
  assert.deepEqual(call('inspect',{change},3).batch.conflicts,['search']);
  await write('search.mjs','export const search=()=>[]');
  assert.deepEqual(call('inspect',{change},3).pending,['@baseline']);
  call('batch-resume',{change,baseHash:done.baseHash},3);
  const broken=call('collect',{...request,baseHash:done.baseHash},3);
  assert.equal(broken.state,'rework');
});

test('skipped assertion, missing mapping and unrelated failure cannot complete',async t=>{
  const {call,write,suite,request}=await fixture(t);
  await write('search.test.mjs',suite.replace("test('[AC2]","test.skip('[AC2]"));
  const skipped=call('collect',request,3);
  assert.deepEqual(skipped.pending,['AC2']);
  await write('search.test.mjs',suite+"\ntest('other',()=>assert.fail())");
  assert.equal(call('collect',{...request,baseHash:skipped.currentHash},3).state,'rework');
});

test('Jest/Vitest mapping rejects stale reports and supports exact test names',async t=>{
  const {call,request,write}=await fixture(t);
  const {baseline}=call('baseline',request);
  const report={baseline:'old',testResults:[{assertionResults:[{fullName:'search 1',status:'passed'},{title:'[AC2] empty',status:'passed'}]}]};
  const input={...request,tests:undefined,report:'test-output.json',mapping:{AC1:['search 1']}};
  await write(input.report,JSON.stringify(report));
  call('collect',input,2);
  await write(input.report,JSON.stringify({...report,baseline}));
  assert.equal(call('collect',input,3).state,'sync_pending');
});

test('escalation stops low-risk resumption and invalidates design approval after contract drift',async t=>{
  const {root,call,request,write}=await fixture(t);
  const low=call('checkpoint',request);
  const high={...request,baseHash:low.currentHash,facts:{...facts,risk:'high'}};
  const rejected=call('checkpoint',high,3);
  assert.equal(call('inspect',{change},3).next,'checkpoint');
  call('collect',{...request,baseHash:rejected.currentHash},2);
  const approval=JSON.stringify({contract:rejected.contract,reviewer:'architecture',design:'clear'});
  const {createHash}=await import('node:crypto');
  await write('review.json',approval);
  const ready=call('checkpoint',{...high,baseHash:rejected.currentHash,
    approval:{file:'review.json',sha256:createHash('sha256').update(approval).digest('hex')}});
  const collected=call('collect',{...high,baseHash:ready.currentHash},3);
  assert.deepEqual(collected.pending,['@review']);
  assert.equal(call('inspect',{change},3).next,'review');
  await fs.writeFile(path.join(root,'sdd/changes/search/DESIGN.md'),'Revised design');
  assert.equal(call('inspect',{change},3).next,'checkpoint');
  call('collect',{...high,baseHash:collected.currentHash},3);
});

test('test-side source mutation invalidates an in-flight collection',async t=>{
  const {write,suite,request,call}=await fixture(t);
  await write('search.test.mjs',suite+"\nimport {appendFileSync} from 'node:fs'; appendFileSync('search.mjs',' ');");
  assert.equal(call('collect',request,4).field,'baseline');
});

test('Git discovery covers deleted and untracked files and invalidates a resumed baseline',async t=>{
  const {call,request,write,root}=await fixture(t);
  const git=(...args)=>assert.equal(spawnSync('git',args,{cwd:root}).status,0);
  git('init','-q');
  git('add','search.mjs');
  git('-c','user.name=fixture','-c','user.email=test@example.org','commit','-qm','base');
  const {ref,files}=call('discover',{});
  assert.deepEqual(files,['search.test.mjs']);
  const collected=call('collect',{...request,scope:{...scope,gitRef:ref}},3);
  assert.equal(collected.state,'sync_pending');
  await write('new.txt','new');
  assert.deepEqual(call('inspect',{change},3).pending,['@baseline']);
  await fs.unlink(path.join(root,'search.mjs'));
  assert.deepEqual(call('discover',{}).files,['new.txt','search.mjs','search.test.mjs']);
});
