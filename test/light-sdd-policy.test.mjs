import test from 'node:test'
import assert from 'node:assert/strict'
import { plan, verdict } from '../skills/light-sdd/scripts/policy.mjs'
const basic = { kind:'feature', risk:'low', trivial:true, unclear:false, complex:false,
  decision:false, resume:false, ruleChange:false }
const route = options => plan({...basic,...options})
const high = route({risk:'high',ruleChange:true})
const pass = {id:'AC1',status:'PASS',baseline:'b1',evidence:'fixture: refund 30, remaining 70'}
const check = (patch={}, p=high) => verdict(p, {baseline:'b1',required:['AC1'],results:[pass],
  review:'clear',sync:'current',...patch}).state
test('L0 no artifacts',()=>assert.equal(route({}).persist,false))
test('fix needs verification',()=>assert.equal(route({kind:'fix'}).level,1))
test('rule change never L0',()=>assert.equal(route({ruleChange:true}).level,1))
test('resume L2',()=>assert.equal(route({resume:true}).level,2))
test('high risk overrides trivial',()=>assert.equal(high.level,3))
test('unknown risk pauses',()=>assert.equal(route({risk:'unknown'}).action,'clarify'))
test('explore stays read only',()=>assert.equal(route({kind:'explore'}).action,'report'))
test('missing input rejected',()=>assert.throws(()=>plan({kind:'fix'})))
test('no empty acceptance',()=>assert.throws(()=>check({required:[]})))
test('no repeated ID',()=>assert.throws(()=>check({results:[pass,pass]})))
test('no unknown ID',()=>assert.throws(()=>check({results:[{...pass,id:'AC2'}]})))
test('missing case',()=>assert.equal(check({required:['AC1','AC2']}),'blocked'))
for (const change of [{baseline:'old'},{evidence:''},{status:'BLOCKED'},{status:'NOT_RUN'}]) {
  test(JSON.stringify(change),()=>assert.equal(check({results:[{...pass,...change}]}),'blocked'))
}
test('fail beats pending',()=>assert.equal(check({results:[{...pass,status:'FAIL'}],sync:'pending'}),'rework'))
test('missing review',()=>assert.equal(check({review:'missing'}),'blocked'))
test('open issue blocks L0',()=>assert.equal(check({review:'open'},route({})),'blocked'))
test('sync conflict',()=>assert.equal(check({sync:'conflict'}),'sync_pending'))
test('cannot skip required sync',()=>assert.equal(check({sync:'na'}),'sync_pending'))
test('simple success',()=>assert.equal(check({review:'missing',sync:'na'},route({})),'done'))
test('full success',()=>assert.equal(check(),'done'))
