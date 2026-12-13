import { check, digest, hash, preview, apply, read, slug } from './store.mjs';
import { plan } from './policy.mjs';

export function route(data, facts) {
  const p = plan(facts);
  const old = data?.index;
  check(p.action === 'implement', 'facts', 'Resolve ambiguity or finish exploration before implementation');
  if (old) {
    const floor = plan(old.facts);
    check(p.level >= floor.level && (!floor.sync || p.sync) && (!floor.design || p.design), 'facts', 'Risk or required sync cannot be downgraded');
  }
  return p;
}
export const designHash = data => hash(JSON.stringify([data.contract,data.design]));

export async function reviewed(root, data, approval) {
  if (!approval?.file) return false;
  const raw = await read(root, approval.file);
  if (!raw || hash(raw) !== approval.sha256) return false;
  const report = JSON.parse(raw);
  return report?.contract === designHash(data) && report.design === 'clear' &&
    typeof report.reviewer === 'string' && !!report.reviewer.trim();
}

export async function prepare(root, patches) {
  check(Array.isArray(patches) && patches.length && new Set(patches.map(p=>p.module)).size === patches.length, 'patches');
  const jobs = [];
  for (const patch of patches) {
    const { module, rules } = patch;
    const { baseHash, nextHash, changes } = await preview(root,{module,rules});
    check(nextHash !== 'ABSENT','module','Cannot synchronize a missing module by deletion');
    jobs.push({module,rules,baseHash,nextHash,changes});
  }
  return jobs;
}

export async function progress(root, jobs) {
  const completed = [], remaining = [], conflicts = [];
  for (const {module,baseHash,nextHash} of jobs) {
    const actual = await digest(root,'sdd/specs/'+slug(module)+'.md');
    if (actual === nextHash) completed.push(module);
    else if (actual === baseHash) remaining.push(module);
    else conflicts.push(module);
  }
  return {completed,remaining,conflicts};
}

// Each job is content addressed. Already applied jobs survive interruption without a second write.
export async function resume(root, jobs, verify) {
  for (const job of jobs) {
    const { completed, conflicts } = await progress(root,jobs);
    if (conflicts.length) break;
    if (completed.includes(job.module)) continue;
    await verify();
    try { await apply(root,job); }
    catch (e) {
      if (e.exit !== 4) throw e;
      return {...await progress(root,jobs), stopped:job.module};
    }
  }
  return progress(root,jobs);
}
