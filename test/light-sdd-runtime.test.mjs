import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { apply, baseline, hash, preview } from '../skills/light-sdd/scripts/store.mjs';


const script = fileURLToPath(new URL('../skills/light-sdd/scripts/check.mjs', import.meta.url));
async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'light-sdd-'));
  t.after(() => fs.rm(root, { recursive:true, force:true }));
  return root;
}

function run(cwd, mode, input, expected = 0, file = script) {
  const r = spawnSync(process.execPath, [file, mode], { cwd, input:JSON.stringify(input), encoding:'utf8' });
  assert.equal(r.status, expected, r.stderr + r.stdout);
  return JSON.parse(r.status === 0 || r.status === 3 ? r.stdout : r.stderr);
}

const facts = { kind:'feature', risk:'high', trivial:true, complex:false, unclear:false, decision:false, resume:false, ruleChange:true };
const patch = { module:'refund', rules:{'REFUND-01':'支持多次部分退款'} };

test('plan, clarify and preview create no files', async t => {
  const root = await fixture(t);
  assert.equal(run(root, 'plan', facts).level, 3);
  assert.equal(run(root, 'plan', { ...facts, unclear:true }).action, 'clarify');
  assert.equal(run(root, 'plan', { ...facts, kind:'explore' }).action, 'report');
  run(root, 'plan', {}, 2);
  assert.equal(run(root, 'sync-preview', patch).baseHash, 'ABSENT');
  assert.deepEqual(await fs.readdir(root), []);
});

test('sync preserves human edits and line endings, refuses stale previews and locks', async t => {
  const root = await fixture(t);
  const file = path.join(root,'sdd/specs/refund.md');
  const input = { ...patch, ...run(root,'sync-preview',patch) };
  assert.ok(run(root,'sync-apply',input).written);
  const before = (await fs.stat(file)).mtimeMs;
  const again = { ...patch, ...await preview(root,patch) };
  assert.equal((await apply(root,again)).written,false);
  assert.equal((await fs.stat(file)).mtimeMs,before);
  const update = {module:'refund',rules:{'REFUND-01':'new','REFUND-03':null}};
  const stale = {...update,...await preview(root,update)};
  await fs.writeFile(file,'# refund\r\nREFUND-01 old\r\n人工备注\r\nREFUND-02 keep\r\nREFUND-03 delete\r\n');
  run(root,'sync-apply',stale,4);
  const current = {...update,...await preview(root,update)};
  await fs.writeFile(file+'.lock','other');
  await assert.rejects(apply(root,current),{exit:4});
  assert.equal(await fs.readFile(file+'.lock','utf8'),'other');
  await fs.unlink(file+'.lock');
  await apply(root,current);
  assert.equal(await fs.readFile(file,'utf8'),'# refund\r\nREFUND-01 new\r\n人工备注\r\nREFUND-02 keep\r\n');
});

test('reject unsafe names, linked directories and case collisions', async t => {
  const root = await fixture(t);
  for (const module of ['..','foo/bar','A','con','a--b','nul','com1','']) {
    await assert.rejects(preview(root,{...patch,module}),{exit:2});
  }
  const outside = await fixture(t);
  await fs.symlink(outside,path.join(root,'sdd'),process.platform === 'win32' ? 'junction' : 'dir');
  await assert.rejects(preview(root,patch),{exit:2});
  assert.deepEqual(await fs.readdir(outside),[]);
  const other = await fixture(t);
  await fs.mkdir(path.join(other,'SDD'));
  await assert.rejects(preview(other,patch),{exit:2});
});

test('L3 change requires current evidence, independent review and a verified module', async t => {
  const root = await fixture(t);
  const dir = path.join(root,'sdd/changes/refund');
  await fs.mkdir(dir,{recursive:true});
  const file = path.join(dir,'SPEC.md');
  const spec = '# Refund\nChange: refund\nState: verifying\nSource: self\nRequired: AC1\n## 验收条件\n- AC1 100 减 30 等于 70\n## 验收索引\n';
  const draft = {change:'refund',body:spec.replace('verifying','draft')};
  const created = run(root,'create',draft);
  run(root,'create',draft,4);
  const scope = {files:['refund.mjs','deleted.mjs'],environment:'local',fixtures:'v1'};
  await fs.writeFile(path.join(root,'refund.mjs'),'export const balance = (a,b) => a-b');
  const input = {change:'refund',scope,facts};
  const blockedDesign = run(root,'checkpoint',{...input,baseHash:created.currentHash},3);
  assert.deepEqual(blockedDesign.pending,['@design']);
  const approval = JSON.stringify({contract:blockedDesign.contract,design:'clear',reviewer:'designer'});
  await fs.writeFile(path.join(root,'approval.json'),approval);
  input.approval={file:'approval.json',sha256:hash(approval)};
  const ready=run(root,'checkpoint',{...input,baseHash:blockedDesign.currentHash});
  assert.equal(ready.state,'implementing');
  run(root,'checkpoint',{...input,baseHash:ready.currentHash,facts:{...facts,risk:'low'}},2);
  const {baseline} = run(root,'baseline',input);
  const report = JSON.stringify({baseline,cases:[{id:'AC1',status:'PASS',actual:'70'}]});
  const row = {id:'AC1',status:'PASS',baseline,evidence:'test.json',sha256:hash(report)};
  const v = input.verification = {baseline,required:['AC1'],results:[row],review:'clear',reviewFile:'review.json',sync:'pending'};
  const check = () => run(root,'verdict',input,3);
  assert.deepEqual(check().pending,['AC1','@review']);
  await fs.writeFile(path.join(root,'test.json'),report);
  assert.deepEqual(check().pending,['@review']);
  const blocked = run(root,'record',{...input,baseHash:ready.currentHash},3);
  assert.equal(blocked.state,'blocked');
  run(root,'record',{...input,baseHash:created.currentHash},4);
  const review=JSON.stringify({baseline,reviewer:'fixture',implementer:'author',independent:true,design:'clear',code:'clear'});
  await fs.writeFile(path.join(root,'review.json'),review);
  assert.deepEqual(check().pending,['@review']);
  v.reviewHash=hash(review);
  assert.equal(check().state,'sync_pending');
  v.sync='current';
  assert.equal(check().state,'sync_pending');
  const {currentHash} = await apply(root,{...patch,...await preview(root,patch)});
  v.modules=[{module:'refund',currentHash}];
  assert.equal(run(root,'verdict',input).state,'done');
  const body = spec+'\n```json\n'+JSON.stringify(input)+'\n```\n';
  assert.equal(run(root,'record',{...input,baseHash:blocked.currentHash}).state,'done');
  assert.match(await fs.readFile(file,'utf8'),/State: done/);
  assert.equal(run(root,'inspect',{change:'refund'}).state,'done');
  await fs.appendFile(path.join(root,'test.json'),' ');
  assert.deepEqual(check().pending,['AC1']);
  await fs.writeFile(path.join(root,'test.json'),report);
  await fs.appendFile(path.join(root,'refund.mjs'),'\n');
  assert.deepEqual(run(root,'inspect',{change:'refund'},3).pending,['@baseline']);
  await fs.writeFile(file,body.replace('Required: AC1','Required: AC2'));
  run(root,'inspect',{change:'refund'},2);
});

test('baseline includes deleted files and is stable across scope ordering',async t=>{
  const root=await fixture(t);
  const scope={files:['x','y'],environment:'test',fixtures:'1'};
  const before=await baseline(root,scope,'contract');
  scope.files.reverse();
  assert.equal(await baseline(root,scope,'contract'),before);
  await fs.writeFile(path.join(root,'x'),'');
  assert.notEqual(await baseline(root,scope,'contract'),before);
  await assert.rejects(baseline(root,{...scope,files:['../x']},'contract'),{exit:2});
});
