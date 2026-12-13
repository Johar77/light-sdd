// Routing and completion policy. The caller derives facts from the request and repository.
function requireThat(ok, message) { if (!ok) throw new TypeError(message) }
export function plan(x) {
  requireThat(['feature','fix','refactor','explore'].includes(x.kind), 'kind')
  requireThat(['low','normal','high','unknown'].includes(x.risk), 'risk')
  for (const k of ['unclear','complex','resume','trivial','ruleChange','decision']) {
    requireThat(typeof x[k] === 'boolean', k)
  }
  if (x.kind === 'explore') return { action: 'report' }
  if (x.risk === 'unknown' || x.unclear) return { action: 'clarify' }
  const level = x.risk === 'high' ? 3 : x.complex || x.resume || x.decision ? 2 :
    x.trivial && x.risk === 'low' && !x.ruleChange && x.kind === 'feature' ? 0 : 1
  return { action:'implement', level, persist:level >= 2, design:x.decision || level === 3,
    review:level === 3, sync:x.ruleChange }
}
const statuses = ['PASS','FAIL','BLOCKED','NOT_RUN']
export function verdict(p, x) {
  requireThat(p.action === 'implement' && [0,1,2,3].includes(p.level), 'plan')
  requireThat(['clear','open','missing'].includes(x.review), 'review')
  requireThat(['current','pending','conflict','na'].includes(x.sync), 'sync')
  requireThat(Array.isArray(x.required) && x.required.length > 0 &&
    x.required.every(id => typeof id === 'string' && id.trim()) &&
    new Set(x.required).size === x.required.length, 'required')
  requireThat(typeof x.baseline === 'string' && x.baseline.trim() && Array.isArray(x.results), 'baseline/results')
  const seen = new Set(), failed = [], pending = []
  for (const row of x.results) {
    requireThat(x.required.includes(row.id) && !seen.has(row.id) && statuses.includes(row.status), 'result')
    seen.add(row.id)
    if (row.baseline !== x.baseline) pending.push(row.id)
    else if (row.status === 'FAIL') failed.push(row.id)
    else if (row.status !== 'PASS' || typeof row.evidence !== 'string' || !row.evidence.trim()) pending.push(row.id)
  }
  pending.push(...x.required.filter(id => !seen.has(id)))
  if (x.review === 'open' || (p.level === 3 && x.review !== 'clear')) pending.push('@review')
  if (failed.length) return { state:'rework', failed, pending }
  if (pending.length) return { state:'blocked', pending }
  if (x.sync === 'conflict' || x.sync === 'pending' || (p.sync && x.sync !== 'current')) return { state:'sync_pending' }
  return { state:'done' }
}
