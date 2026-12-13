import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize, summarizeProbes } from '../scripts/light-sdd-benchmark.mjs';

test('matrix separates hosts and counts missed high risk and cached usage',()=>{
  const sample={suite:'matrix',host:'codex',model:null,variant:'light',input:100,cached:40,output:5,total:105,ms:51,
    answers:{levels:[0,0,0,1,1,1,2,2,2,3,3,2]}};
  const groups=summarizeProbes([sample,{...sample,host:'claude'}]);
  assert.equal(groups.length,2);
  assert.equal(groups[0].missedHighRisk,1);
  assert.equal(groups[0].matched,11);
  assert.equal(groups[0].nonCached.median,65);
  assert.throws(()=>summarizeProbes([{...sample,total:0}]));
});

const row = {task:'label',variant:'light',level:0,run:1,cost:1,passed:true,cache:'cold',files:0,
  missedRisk:false,falseDone:false,regression:false};
test('include failures in cost and separate cache conditions', () => {
  const [cold,warm] = summarize([row,{...row,run:2,cost:3,passed:false},{...row,cache:'warm',cost:null}]);
  assert.equal(cold.costPerSuccess,4);
  assert.equal(cold.median,2);
  assert.equal(cold.p90,3);
  assert.equal(warm.costPerSuccess,null);
  assert.equal(summarize([{...row,passed:false}])[0].costPerSuccess,null);
  assert.throws(()=>summarize([row,row]));
});
