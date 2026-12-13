// Run an isolated L2 example. All observations come from the fixture below.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const script = fileURLToPath(new URL('../skills/light-sdd/scripts/check.mjs', import.meta.url));
const root = await fs.mkdtemp(path.join(os.tmpdir(),'light-sdd-demo-'));
console.log('示例目录',root);
function invoke(mode, data, exit=0) {
  const r = spawnSync(process.execPath,[script,mode],{cwd:root,input:JSON.stringify(data),encoding:'utf8'});
  assert.equal(r.status,exit,r.stderr || r.stdout);
  const answer=JSON.parse(r.stdout);
  console.log(mode, answer.state ?? answer.action ?? answer.file ?? answer.baseline);
  return answer;
}
const facts={kind:'feature',risk:'normal',complex:false,resume:true,unclear:false,trivial:false,ruleChange:true,decision:false};
const change='search', scope={files:['search.mjs'],environment:'node-'+process.versions.node,fixtures:'sample-1'};
assert.equal(invoke('plan',facts).level,2);
const body=`# 名称检索

Change: search
State: draft
Source: self
Required: AC1,AC2

## 验收条件

- AC1 忽略大小写检索指定文本。
- AC2 空搜索保留全部结果。

## 验收索引
`;
const initial=invoke('create',{change,body});
await fs.writeFile(path.join(root,'search.mjs'),"export const search=(items,q)=>items.filter(v=>v.toLowerCase().includes(q.toLowerCase()));\n");
const {baseline}=invoke('baseline',{scope,change});
const {pathToFileURL}=await import('node:url');
const {search}=await import(pathToFileURL(path.join(root,'search.mjs')));
const data=['Red','Blue'];
const observations=[search(data,'BL'),search(data,'')];
assert.deepEqual(observations,[['Blue'],data]);
assert.equal(invoke('baseline',{scope,change}).baseline,baseline);
const required=['AC1','AC2'];
const cases=required.map((id,i)=>({id,status:'PASS',actual:JSON.stringify(observations[i])}));
const evidence='observed.json', report=JSON.stringify({baseline,cases});
await fs.writeFile(path.join(root,evidence),report);
const sha256=createHash('sha256').update(report).digest('hex');
const verification={required,baseline,review:'missing',sync:'pending',results:required.map(id=>({id,baseline,status:'PASS',evidence,sha256}))};
const input={change,scope,facts,verification};
const state=invoke('record',{...input,baseHash:initial.currentHash},3);
assert.equal(state.state,'sync_pending');
const patch={module:'search',rules:{'SEARCH-01':'名称检索忽略大小写，空条件返回全部结果。'}};
const preview=invoke('sync-preview',patch);
const written=invoke('sync-apply',{...patch,baseHash:preview.baseHash,nextHash:preview.nextHash});
verification.modules=[{module:'search',currentHash:written.currentHash}];
verification.sync='current';
assert.equal(invoke('record',{...input,baseHash:state.currentHash}).state,'done');
assert.equal(invoke('inspect',{change}).state,'done');
await fs.appendFile(path.join(root,'search.mjs'),'// changed\n');
assert.equal(invoke('inspect',{change},3).state,'blocked');
console.log('已验证代码变更使旧证据失效。');
