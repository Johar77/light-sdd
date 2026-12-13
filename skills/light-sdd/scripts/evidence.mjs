import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { run } from 'node:test';
import { baseline, check, digest, read, saveReport } from './store.mjs';

const exec = promisify(execFile);
export async function discover(root, ref = 'HEAD') {
  check(typeof ref === 'string' && /^(?:HEAD|[a-f0-9]{40,64})$/.test(ref), 'ref');
  const git = async args => (await exec('git', args, { cwd:root, maxBuffer:8*1024*1024 })).stdout;
  check(!(await git(['rev-parse','--show-prefix'])).trim(), 'root', 'Run discovery at Git root');
  const revision = (await git(['rev-parse','--verify',ref + '^{commit}'])).trim();
  const files = new Set();
  for (const args of [['diff','--no-renames','--name-only','-z',revision,'--'], ['ls-files','--others','--exclude-standard','-z']]) {
    for (const file of (await git(args)).split('\0')) if (file && !/^sdd\//i.test(file)) files.add(file);
  }
  return { ref:revision, files:[...files].sort() };
}

export async function currentBaseline(root, scope, contract) {
  if (!scope?.gitRef) return baseline(root, scope, contract);
  check(/^[a-f0-9]{40,64}$/.test(scope.gitRef), 'gitRef', 'Pin the revision returned by discover');
  const {ref, files} = await discover(root, scope.gitRef);
  check(Array.isArray(scope.files), 'files');
  return baseline(root, {...scope,files:[...new Set([...scope.files,...files])]}, [contract,ref]);
}

function matchCases(required, tests, mapping = {}) {
  check(mapping && typeof mapping === 'object' && !Array.isArray(mapping), 'mapping');
  for (const [id,names] of Object.entries(mapping)) {
    check(required.includes(id) && Array.isArray(names) && names.length && names.every(n => typeof n === 'string' && n.trim()), 'mapping');
  }
  return required.map(id => {
    const names = mapping[id];
    const selected = tests.filter(t => names ? names.includes(t.name) : t.name.includes('[' + id + ']'));
    const missing = names?.some(name => !selected.some(t => t.name === name));
    const status = selected.some(t => t.status === 'FAIL') ? 'FAIL' :
      missing || !selected.length || selected.some(t => t.status !== 'PASS') ? 'NOT_RUN' : 'PASS';
    return { id, status, actual:selected.map(t => t.name + ' ' + t.status).join(', ').slice(0,1024) };
  });
}

// Execute only explicitly selected project tests, never shell strings from a spec.
async function nodeCases(root, files) {
  for (const file of files) {
    check(typeof file === 'string' && /\.(?:test|spec)\.[cm]?js$/.test(file) && !/[*?[\]{}]/.test(file), 'tests');
    check(await digest(root, file) !== 'ABSENT', 'tests');
  }
  const tests = [];
  const stream = run({files, concurrency:1, timeout:30000});
  for await (const event of stream) {
    if (!['test:pass','test:fail'].includes(event.type)) continue;
    const d = event.data;
    tests.push({name:d.name, status:d.skip || d.todo ? 'NOT_RUN' : event.type === 'test:fail' ? 'FAIL' : 'PASS'});
  }
  check(tests.length, 'tests', 'No test results received');
  return tests;
}

async function importedCases(root, report, before) {
  const bytes = await read(root,report);
  check(bytes, 'report');
  const doc = JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,''));
  check(doc.baseline === before && Array.isArray(doc.testResults), 'report', 'Require a baseline-bound Jest or Vitest JSON report');
  const tests = [];
  for (const suite of doc.testResults) {
    check(Array.isArray(suite.assertionResults), 'assertionResults');
    for (const row of suite.assertionResults) {
      const name = row.fullName || row.title;
      check(typeof name === 'string' && name, 'testName');
      tests.push({name,status:row.status === 'passed' ? 'PASS' : row.status === 'failed' ? 'FAIL' : 'NOT_RUN'});
    }
    if (suite.status === 'failed') tests.push({name:'suite',status:'FAIL'});
  }
  if (doc.success === false || doc.numFailedTests > 0) tests.push({name:'run',status:'FAIL'});
  return tests;
}

export async function collect(root,input,data) {
  const {scope, tests, report, mapping, change} = input;
  check(Array.isArray(scope?.files), 'scope');
  const contract = [data.contract,data.design];
  const before = await currentBaseline(root,scope,contract);
  let observations;
  if (report !== undefined) {
    check(tests === undefined && typeof report === 'string', 'report');
    observations = await importedCases(root,report,before);
  } else {
    check(Array.isArray(tests) && tests.length && tests.every(file => scope.files.includes(file)), 'tests');
    observations = await nodeCases(root,tests);
  }
  const after = await currentBaseline(root,scope,contract);
  check(before === after && await digest(root,'sdd/changes/'+change+'/SPEC.md') === data.baseHash &&
    await digest(root,'sdd/changes/'+change+'/DESIGN.md') === data.design, 'baseline', 'Changed during tests', 4);
  const cases = matchCases(data.required,observations,mapping);
  const suiteFailed = observations.some(t => t.status === 'FAIL');
  const proof = await saveReport(root,change,{baseline:before,cases,suiteFailed,runner:report ? 'jest-compatible' : 'node:test'});
  const results = cases.map(({id,status}) => ({id,status,baseline:before,...proof}));
  return {required:data.required,baseline:before,results,review:'missing',sync:input.facts.ruleChange ? 'pending' : 'na'};
}
