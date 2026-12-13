import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export function summarize(rows) {
  const groups = new Map(), runs = new Set();
  if (!Array.isArray(rows) || !rows.length) throw Error('Expected an array of measured runs');
  for (const row of rows) {
    const { task, variant, level, run, cost, passed, cache, files, missedRisk, falseDone, regression } = row;
    if (!['native','simple','full','light'].includes(variant) || ![0,1,2,3].includes(level) ||
        !['cold','warm'].includes(cache) || typeof task !== 'string' || !task.trim() ||
        !Number.isInteger(run) || run < 1 || !(cost === null || (Number.isFinite(cost) && cost >= 0)) ||
        !Number.isInteger(files) || files < 0 ||
        ![passed,missedRisk,falseDone,regression].every(x => typeof x === 'boolean')) throw Error('Invalid run');
    const key = [row.host, row.model, level, cache, variant].filter(x=>x!==undefined).join('/');
    const id = JSON.stringify([key,task,run]);
    if (runs.has(id)) throw Error('Duplicate run');
    runs.add(id);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return [...groups].map(([group, samples]) => {
    const n = samples.length, passed = samples.filter(r => r.passed).length;
    const costs = samples.map(r => r.cost);
    const known = !costs.includes(null);
    costs.sort((a,b) => a-b);
    return {
      group, runs:n, passed, passRate:passed/n,
      median:known ? (costs[Math.floor((n-1)/2)] + costs[Math.floor(n/2)])/2 : null,
      p90:known ? costs[Math.ceil(n*0.9)-1] : null,
      costPerSuccess:known && passed ? costs.reduce((a,b) => a+b,0)/passed : null,
      failures:samples.filter(r => !r.passed || r.missedRisk || r.falseDone || r.regression ||
        (r.level < 2 && r.variant === 'light' && r.files > 0)).map(r => [r.task,r.run])
    };
  });
}

export function summarizeProbes(rows) {
  const groups=new Map();
  for (const r of rows) {
    const levels=r.answers?.levels;
    if (r.suite!=='matrix' || !Array.isArray(levels) || levels.length!==12 ||
        !levels.every(x=>[0,1,2,3].includes(x)) || ![r.input,r.cached,r.output].every(n=>Number.isInteger(n)&&n>=0) ||
        r.cached>r.input || r.total!==r.input+r.output || !['native','simple','full','light'].includes(r.variant)) {
      throw Error('Invalid matrix result');
    }
    const key=JSON.stringify([r.host,r.model,r.variant]);
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(r);
  }
  return [...groups.values()].map(samples=>{
    const {host,model,variant}=samples[0];
    const n=samples.length;
    const stats=values=>{
      values.sort((a,b)=>a-b);
      return {median:(values[(n-1)>>1]+values[n>>1])/2,p90:values[Math.ceil(.9*n)-1]};
    };
    const errors=samples.flatMap((row,i)=>row.answers.levels.flatMap((actual,j)=>{
      const expected=Math.floor(j/3);
      return actual===expected ? [] : [{sample:i+1,case:j+1,expected,actual}];
    }));
    return {host,model,variant,runs:n,matched:n*12-errors.length,cases:n*12,
      missedHighRisk:errors.filter(x=>x.expected===3).length,
      total:stats(samples.map(r=>r.total)),cached:stats(samples.map(r=>r.cached)),
      nonCached:stats(samples.map(r=>r.total-r.cached)),ms:stats(samples.map(r=>r.ms)),errors};
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const source = (await fs.readFile(process.argv[2], 'utf8')).trim();
  const output = process.argv[3] === '--matrix' ? summarizeProbes(source.split(/\r?\n/).map(line=>JSON.parse(line))) : summarize(JSON.parse(source));
  console.log(JSON.stringify(output,null,2));
}
