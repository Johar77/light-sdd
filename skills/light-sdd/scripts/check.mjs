import { collect, currentBaseline, discover } from './evidence.mjs';
import { designHash, route, reviewed, prepare, resume, progress } from './workflow.mjs';
import { plan, verdict } from './policy.mjs';
import { check, read, hash, digest, preview, apply, slug, saveChange } from './store.mjs';

const text = v => typeof v === 'string' && v.trim();
const parse = data => JSON.parse(data.toString('utf8').replace(/^\uFEFF/, ''));
const ac = /^AC[1-9]\d*$/;
function spec(body, change) {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const meta = {}, ids = [], contract = [];
  let section, fence, index, json = [];
  for (const line of lines) {
    if (fence) {
      if (line.trim() === fence) {
        if (section === '验收索引') {
          index = parse(json.join('\n'));
          check(index && typeof index === 'object' && !Array.isArray(index), 'index');
        }
        fence = null;
      } else if (section === '验收索引') json.push(line);
      else if (section !== '评审记录') contract.push(line);
      continue;
    }
    const block = line.match(/^(```|~~~)(.*)$/);
    if (block) {
      fence = block[1];
      if (section === '验收索引') check(!index && block[2].trim() === 'json', 'index');
      continue;
    }
    const heading = line.match(/^## (.+)$/);
    if (heading) {
      section = heading[1].trim();
      if (['验收条件','验收索引'].includes(section)) {
        check(!meta[section], section);
        meta[section] = true;
      }
    }
    if (section === '验收索引' || section === '评审记录') continue;
    const key = line.match(/^(Change|Source|Required|State): *(.*)$/);
    if (key) {
      check(!section && !meta[key[1]] && text(key[2]), key[1]);
      meta[key[1]] = key[2].trim();
      if (key[1] === 'State') continue;
    }
    if (section === '验收条件' && /^- AC/.test(line)) {
      const match = line.match(/^- (AC[1-9]\d*) +\S/);
      check(match && !ids.includes(match[1]), 'AC');
      ids.push(match[1]);
    }
    if (line.trim()) contract.push(line);
  }
  check(!fence && meta.Change === change && meta.Source && meta.Required, 'metadata');
  check(['draft','implementing','verifying','blocked','rework','sync_pending','done'].includes(meta.State), 'State');
  const required = meta.Required.split(',').map(id => id.trim());
  check(required.length === ids.length && new Set(required).size === ids.length && required.every(id => ac.test(id) && ids.includes(id)), 'Required');
  return { source:meta.Source, recorded:meta.State, required, contract:contract.join('\n'), index };
}

async function context(root, input) {
  const dir = 'sdd/changes/' + slug(input.change) + '/';
  const bytes = await read(root, dir + 'SPEC.md');
  check(bytes, 'change', 'Missing SPEC.md');
  const data = spec(bytes.toString('utf8'), input.change);
  const design = await digest(root, dir + 'DESIGN.md');
  return { ...data, design, body:bytes.toString('utf8'), baseHash:hash(bytes) };
}

// An attestation records observed results, not a model's PASS string.
// It must be independently checked against the actual test run by the caller.
async function observed(root, row, current) {
  if (row.status !== 'PASS' || row.baseline !== current || !text(row.evidence)) return row;
  const report = await read(root, row.evidence);
  if (report && hash(report) === row.sha256) {
    const doc = parse(report);
    if (doc?.suiteFailed === true) return { ...row, status:'FAIL' };
    if (doc?.baseline === current && Array.isArray(doc.cases)) {
      const matches = doc.cases.filter(item => item?.id === row.id);
      if (matches.length === 1 && matches[0].status === 'PASS' && text(matches[0].actual)) return row;
    }
  }
  return { ...row, status:'NOT_RUN' };
}

async function evaluate(root, input, data) {
  const p = route(data, input.facts);
  check(p.action === 'implement', 'facts');
  const v = input.verification;
  check(v && Array.isArray(v.results) && Array.isArray(v.required) && v.required.every(id => ac.test(id)), 'verification');
  if (data) check(JSON.stringify(data.required) === JSON.stringify(v.required), 'required');
  const current = await currentBaseline(root, input.scope, data ? [data.contract, data.design] : v.required);
  const results = await Promise.all(v.results.map(row => observed(root, row, current)));
  if (v.baseline !== current) return { state:'blocked', baseline:current, pending:['@baseline'] };
  let review = v.review, sync = v.sync;
  if (p.review && review === 'clear') {
    const approval = data?.index?.approval;
    if (!approval || data.index.facts.risk !== 'high' || !await reviewed(root, data, approval)) review = 'missing';
    const record = v.reviewFile && await read(root, v.reviewFile);
    const r = record && parse(record);
    if (!(r && hash(record) === v.reviewHash && r.baseline === current && text(r.reviewer) && r.reviewer.trim() && text(r.implementer) && r.reviewer.trim().toLowerCase() !== r.implementer.trim().toLowerCase() && r.independent === true && r.design === 'clear' && r.code === 'clear')) review = 'missing';
  }
  if (p.sync && sync === 'current') {
    if (!Array.isArray(v.modules) || !v.modules.length) sync = 'pending';
    else for (const m of v.modules) {
      const actual = await digest(root, 'sdd/specs/' + slug(m.module) + '.md');
      if (actual === 'ABSENT' || actual !== m.currentHash) sync = 'conflict';
    }
  }
  const jobs = data?.index?.jobs ?? input.jobs;
  if (jobs) {
    const status = await progress(root, jobs);
    if (jobs.some(job=>job.needsPreview) || status.conflicts.length || status.remaining.length) sync = 'pending';
  }
  const result = verdict(p, { ...v, results, review, sync, baseline:current });
  if (result.state === 'done' || result.state === 'sync_pending') {
    const latest = data && await context(root, input);
    const confirmed = await currentBaseline(root, input.scope, latest ? [latest.contract, latest.design] : v.required);
    if (confirmed !== current) return { state:'blocked', baseline:confirmed, pending:['@baseline'] };
  }
  return { ...result, baseline:current };
}

async function persist(root, data, input, result) {
  const newline = data.body.includes('\r\n') ? '\r\n' : '\n';
  const index = JSON.stringify({change:input.change, facts:input.facts, scope:input.scope, approval:input.approval, verification:input.verification, jobs:input.jobs}, null, 2);
  const block = ['```json',index,'```'].join('\n').replaceAll('\n',newline);
  const match = /^## 验收索引[ \t]*\r?$/m.exec(data.body);
  check(match, 'index', 'Missing acceptance index heading');
  const end = match.index + match[0].trimEnd().length;
  const prefix = data.body.slice(0,end).replace(/^State: *[^\r\n]+/m, 'State: ' + result.state);
  const tail = data.body.slice(end);
  const fence = /^```json\r?\n[\s\S]*?^```[ \t]*(?=\r?$)/m;
  const body = data.index ? prefix + tail.replace(fence, () => block) : prefix + newline + block + newline + tail;
  const updated = spec(body, input.change);
  check(updated.contract === data.contract && updated.recorded === result.state &&
    JSON.stringify(updated.index, null, 2) === index, 'index');
  const saved = await saveChange(root, input.change, body, input.baseHash);
  return { ...result, ...saved };
}

async function run(mode, input) {
  const root = process.cwd();
  if (mode === 'plan') return plan(input);
  if (mode === 'create') {
    check(text(input.body), 'body');
    const data = spec(input.body, slug(input.change));
    check(data.recorded === 'draft' && !data.index, 'State');
    return saveChange(root, input.change, input.body, 'ABSENT');
  }
  if (mode === 'discover') return discover(root,input.ref);
  if (['record','checkpoint','collect','batch-preview','batch-apply','batch-resume'].includes(mode)) {
    const data = await context(root,input);
    const old = data.index;
    check(data.baseHash === input.baseHash, 'baseHash', 'SPEC changed; inspect again', 4);
    if (mode.startsWith('batch-')) {
      check(old?.facts?.ruleChange && old.change === input.change, 'batch');
      const verify = async () => {
        check(await digest(root,'sdd/changes/'+input.change+'/SPEC.md') === data.baseHash,'baseHash','SPEC changed',4);
        const result = await evaluate(root,old,data);
        check(['sync_pending','done'].includes(result.state),'verification','Reverify before sync',3);
      };
      await verify();
      if (mode === 'batch-preview') {
        const jobs = await prepare(root,input.patches);
        check(!old.jobs || old.jobs.every(job=>jobs.some(j=>j.module === job.module)), 'patches','Include all previously planned modules');
        const revision = hash(JSON.stringify([input.baseHash,jobs]));
        return { jobs, revision };
      }
      if (mode === 'batch-apply') {
        const jobs = await prepare(root,input.patches);
        check(!old.jobs || old.jobs.every(job=>jobs.some(j=>j.module === job.module)), 'patches');
        check(input.revision === hash(JSON.stringify([input.baseHash,jobs])), 'revision','Preview changed',4);
        old.jobs = jobs;
        old.verification.sync = 'pending';
        const saved = await persist(root,data,{...old,baseHash:input.baseHash},{state:'sync_pending'});
        return run('batch-resume',{change:input.change,baseHash:saved.currentHash});
      }
      check(old.jobs?.length && old.jobs.every(job=>!job.needsPreview),'jobs','No saved sync plan');
      const batch = await resume(root,old.jobs,verify);
      if (batch.remaining.length || batch.conflicts.length) return {state:'sync_pending',batch,currentHash:data.baseHash};
      const v = old.verification;
      v.sync = 'current';
      v.modules = old.jobs.map(({module,nextHash})=>({module,currentHash:nextHash}));
      const result = await evaluate(root,old,data);
      return {...await persist(root,data,{...old,baseHash:data.baseHash},result),batch};
    }
    const p = route(data,input.facts);
    if (old) {
      check(old.change === input.change && old.verification.required.every(id=>data.required.includes(id)),
        'Required','Existing acceptance IDs cannot be silently dropped');
    }
    if (mode !== 'checkpoint') {
      check(!input.approval || input.approval.sha256 === old?.approval?.sha256, 'approval', 'Use checkpoint to approve the design', 3);
      check(!p.review || (old?.facts.risk === 'high' && await reviewed(root,data,old.approval)), 'approval', 'Complete the design checkpoint first', 3);
    }
    const approval = mode === 'checkpoint' ? input.approval ?? old?.approval : old?.approval;
    const request = {...input,approval,jobs:old?.jobs};
    if (mode === 'record' && old?.jobs) {
      check(input.verification?.sync !== 'current' || old.verification.sync === 'current', 'sync', 'Resume the batch to verify its modules');
    }
    if (mode === 'checkpoint') {
      const ready = !p.review || await reviewed(root,data,approval);
      const baseline = await currentBaseline(root,input.scope,[data.contract,data.design]);
      request.verification = {baseline,required:data.required,results:[],review:old?.verification.review === 'open'?'open':'missing',sync:p.sync?'pending':'na'};
      if (old?.jobs) request.jobs = old.jobs.map(job=>({...job,needsPreview:true}));
      const result = ready ? {state:'implementing'} : {state:'blocked',pending:['@design']};
      return {...await persist(root,data,request,result),contract:designHash(data)};
    }
    if (mode === 'collect') {
      request.verification = await collect(root,request,data);
      if (old?.verification.review === 'open') request.verification.review = 'open';
    }
    if (old?.jobs && request.verification.baseline !== old.verification.baseline) {
      request.jobs = old.jobs.map(job => ({...job, needsPreview:true}));
    }
    const result = await evaluate(root,request,data);
    return {...await persist(root,data,request,result),...(mode === 'collect' ? {verification:request.verification} : {})};
  }
  if (mode === 'sync-preview') {
    const { after, ...summary } = await preview(root, input);
    return summary;
  }
  if (mode === 'sync-apply') return apply(root, input);
  check(['baseline','inspect','verdict'].includes(mode), 'mode');
  const data = input.change !== undefined || mode === 'inspect' ? await context(root, input) : null;
  if (mode === 'baseline') {
    check(data || Array.isArray(input.required), 'required');
    return { baseline:await currentBaseline(root, input.scope, data ? [data.contract, data.design] : input.required) };
  }
  if (mode === 'inspect') {
    const { source, recorded, required, index } = data;
    const summary = { source, recorded, required, baseHash:data.baseHash, specHash:hash(data.contract), contract:designHash(data) };
    if (!index) return { ...summary, state:'blocked', pending:required };
    check(index.change === input.change, 'change');
    if (index.facts.risk === 'high' && !await reviewed(root,data,index.approval)) {
      return { ...summary, level:3, state:'blocked', pending:['@design'], next:'checkpoint' };
    }
    const result = await evaluate(root,index,data);
    const batch = index.jobs && await progress(root,index.jobs);
    const next = result.state === 'done' ? 'done' :
      result.state === 'rework' ? 'repair' :
      result.state === 'sync_pending' ? (!batch || batch.conflicts.length || index.jobs.some(j=>j.needsPreview) ? 'batch-preview' : 'batch-resume') :
      result.pending?.length === 1 && result.pending[0] === '@review' ? 'review' : 'collect';
    return { ...summary, level:plan(index.facts).level, scope:index.scope, batch, next, ...result };
  }
  check(!plan(input.facts).persist || data, 'change', 'L2/L3 require a change');
  return evaluate(root, input, data);
}

try {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const result = await run(process.argv[2], parse(Buffer.concat(chunks)));
  console.log(JSON.stringify(result));
  if (result.state && !['done','implementing'].includes(result.state)) process.exitCode = 3;
} catch (error) {
  const exit = error.exit ?? (error.code && error.code !== 'ERR_INVALID_ARG_TYPE' ? 5 : 2);
  const message = error.exit ? error.message : error instanceof SyntaxError ? 'Invalid JSON' :
    error.code || (error instanceof TypeError && /^\w+$/.test(error.message) ? error.message : 'Invalid input');
  console.error(JSON.stringify({ code:exit, field:error.field ?? 'input', message }));
  process.exitCode = exit;
}
