import { resolve } from 'node:path';
import { mkdirSync, readdirSync } from 'node:fs';
import { exists, local, optional, read, safe, template, write } from './files.mjs';
import { digest, slug } from './markdown.mjs';
import { planningBase } from './git.mjs';
import { workflow, pending, ready, scope, tasks, check } from './workflow.mjs';
import { describeReview } from './review.mjs';

const activeFile = local + '/active';
const ledger = name => local + '/' + name + '.json';
const folder = name => 'sdd/changes/' + name;
const labels = { requirements: '首稿（需求）', bugfix: '首稿（缺陷）', design: '设计', task: '任务' };

export function active() {
  const selected = optional(activeFile).trim();
  if (selected && exists(folder(slug(selected)))) return selected;
  const names = changes();
  if (names.length > 1) throw Error('有多个变更，请运行 sdd-status --all 并用 --change <名称> 指定');
  return names[0] ?? null;
}

export function changes() {
  if (!exists('sdd/changes')) return [];
  return readdirSync('sdd/changes', { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
}

export function listChanges() {
  const selected = optional(activeFile).trim();
  const names = changes();
  if (!names.length) return console.log('当前没有变更。下一步：sdd-new <name> 或 sdd-fix <name>');
  for (const name of names) console.log(name === selected ? name + '（当前）' : name);
  console.log('查看指定变更：sdd-status --change <名称>');
}

function snapshots() {
  const specs = Object.create(null);
  if (exists('sdd/specs')) {
    for (const domain of readdirSync('sdd/specs')) {
      const path = 'sdd/specs/' + domain + '/spec.md';
      if (exists(path)) specs[slug(domain)] = read(path);
    }
  }
  return specs;
}

export function create(kind, input) {
  const name = slug(input);
  if (exists(folder(name)) || exists(ledger(name))) throw Error('变更已存在：' + name);
  const base = exists('.git') ? planningBase() : null;
  const state = {
    name, kind, base, specs: snapshots(), approved: {}, application: null, previous: optional(activeFile).trim(),
  };
  mkdirSync(safe(folder(name)), { recursive: true });
  write(ledger(name), JSON.stringify(state, null, 2), true);
  write(activeFile, name);
  return name;
}

export function closeChange(state) {
  if (optional(activeFile).trim() !== state.name) return;
  const previous = state.previous && slug(state.previous);
  write(activeFile, previous && exists(folder(previous)) ? previous : '');
}

export class Change {
  constructor(name, explicit = false) {
    this.name = slug(name);
    this.target = explicit ? ' --change ' + name : '';
    this.folder = folder(this.name);
    this.ledger = ledger(this.name);
    if (!exists(this.folder)) throw Error('找不到变更：' + name + '。可运行 sdd-status --all');
    if (!exists(this.ledger)) throw Error('缺少本地审批记录：' + this.ledger);
    this.state = JSON.parse(read(this.ledger));
    if (this.state.name !== name || !['new', 'fix', 'quick'].includes(this.state.kind))
      throw Error('审批记录不匹配：' + name);
    this.nodes = workflow(this.state.kind);
    this.reconcile();
  }

  path(id) { return this.folder + '/' + id + '.md'; }
  content(id) { return optional(this.path(id)); }
  get taskId() { return this.state.kind === 'quick' ? 'bugfix' : 'task'; }
  get shown() { return this.state.shown ? [this.state.shown].flat() : []; }

  save() {
    const data = JSON.stringify(this.state, null, 2);
    if (data !== read(this.ledger)) write(this.ledger, data);
  }

  // Invalidating a document never removes its content or downstream work.
  reconcile() {
    this.invalidated = [];
    let stale = false;
    for (const { id, carriesTasks } of this.nodes) {
      const approval = this.state.approved[id];
      if (!approval) stale = true;
      if (!stale) {
        try { stale = approval !== digest(scope(id, this.content(id), carriesTasks)); }
        catch { stale = true; } // A deleted or malformed task file must be reviewable again.
      }
      if (stale && approval) {
        this.invalidated.push(id + '.md');
        delete this.state.approved[id];
        delete this.state.verified;
      }
    }
    // In older ledgers, approving the final draft also authorized implementation.
    if (!Object.hasOwn(this.state, 'application')) this.state.application = this.approvalStamp;
    if (!this.applied) {
      this.state.application = null;
      delete this.state.verified;
    }
    this.save();
  }

  get next() { return ready(this.nodes, this.state.approved); }

  get approvalStamp() {
    const approvals = this.nodes.map(({ id }) => this.state.approved[id]);
    return approvals.every(Boolean) ? digest(JSON.stringify(approvals)) : null;
  }

  get applied() {
    return !this.state.promotion && Boolean(this.state.application && this.state.application === this.approvalStamp);
  }

  apply() {
    if (this.state.promotion) throw Error('修复流程转换尚未完成，请运行 sdd-continue --standard' + this.target);
    const drafts = this.nodes.map(node => ({ ...node, text: this.content(node.id) }));
    const open = drafts.filter(n => !this.state.approved[n.id]);
    const failures = open
      .map(n => [n, check(n, n.text)])
      .filter(([, problems]) => problems.length);
    if (failures.length)
      throw Error(failures.map(([n, problems]) => n.id + '.md：' + problems.join('；')).join('\n'));
    for (const draft of drafts) {
      const approved = this.state.approved[draft.id];
      if (approved && approved !== this.reviewEntry(draft, draft.text).hash)
        throw Error('已批准的稿件发生变化：' + draft.id + '.md，请重新运行 sdd-status' + this.target + ' 审阅');
    }
    const entries = open.map(n => this.reviewEntry(n, n.text));
    this.requireShown(entries);
    this.approve(entries);
    this.state.application = this.approvalStamp;
    this.save();
    if (entries.length) console.log('本次批准：' + entries.map(({ id, hash }) => id + '.md ' + hash.slice(0, 10)).join('、'));
  }

  reviewEntry({ id, carriesTasks }, text) {
    let body = text;
    try { body = scope(id, text, carriesTasks); }
    catch { /* Incomplete drafts still have a displayable revision. */ }
    return { id, hash: digest(body), body };
  }

  requireShown(entries) {
    const shown = this.shown;
    const stale = entries.filter(({ id, hash }) => shown.find(entry => entry.id === id)?.hash !== hash);
    if (stale.length) throw Error('稿件未展示或版本已变化：' + stale.map(({ id }) => id + '.md').join('、') +
      '。请运行 sdd-status' + this.target + ' 并重新审阅');
  }

  approve(entries) {
    this.state.reviewed ??= {};
    for (const { id, hash, body } of entries) {
      this.state.approved[id] = hash;
      this.state.reviewed[id] = body;
    }
  }

  promote() {
    if (this.state.kind !== 'quick') throw Error('只有快速修复可以转入标准流程');
    const current = this.content('bugfix');
    if (!this.state.promotion) {
      tasks(current);
      const backup = local + '/' + this.name + '-quick-' + digest(current) + '.md';
      if (!exists(backup)) write(backup, current, true);
      this.state.promotion = backup;
      this.save();
    }
    const backup = this.state.promotion;
    const text = read(backup);
    const { start } = tasks(text);
    const lines = text.split('\n');
    const task = '# ' + this.name + ' tasks\n\n' + lines.slice(start).join('\n');
    const bugfix = lines.slice(0, start).join('\n').trimEnd() + '\n';
    if (current !== text && current !== bugfix)
      throw Error('转入标准流程期间原稿发生变化，请核对备份：' + backup);
    if (!exists(this.path('task'))) write(this.path('task'), task, true);
    if (!exists(this.path('design'))) write(this.path('design'), template('design', 'fix'), true);
    if (current !== bugfix) write(this.path('bugfix'), bugfix);
    this.state.kind = 'fix';
    this.state.approved = {};
    this.state.application = null;
    delete this.state.verified;
    delete this.state.shown;
    delete this.state.reviewed;
    delete this.state.promotion;
    this.nodes = workflow('fix');
    this.save();
    console.log('已转入标准修复。原稿备份：' + backup);
    this.display();
  }

  showProgress(verified) {
    if (!this.applied) {
      console.log('当前阶段：待开工\n待审阅文件：无\n下一步：sdd-apply' + this.target);
      return;
    }
    const { items, waves, current } = tasks(this.content(this.taskId));
    const pending = items.filter(i => !i.done);
    const phase = verified ? '已验证' : pending.length ? 'TDD 实现' : 'TDD 完成，待验证';
    console.log('当前阶段：' + phase);
    console.log('待审阅文件：无');
    console.log('基线：' + (this.state.base || 'HEAD'));
    if (!verified && this.state.verified) console.log('验证已失效：代码、文档或检查脚本已变化');
    console.log('任务进度：' + (items.length - pending.length) + '/' + items.length);
    if (current) {
      console.log('当前批次 ' + current.number + '/' + waves.length + '：' + current.pending.map(t => t.id).join(' + '));
      console.log('本批待执行：\n' + current.pending.map(t => t.title).join('\n'));
      const action = current.pending.length > 1 ? '并行执行本批任务' : '执行本批任务';
      console.log('下一步：' + action + '，完成后运行 sdd-status' + this.target);
      return;
    }
    if (pending.length) console.log('剩余任务：\n' + pending.map(i => i.text.split('\n', 1)[0]).join('\n'));
    const next = verified ? 'sdd-sync' + this.target + '（检查影响范围）'
      : pending.length ? '继续执行未完成的任务' : 'sdd-verify' + this.target;
    console.log('下一步：' + next);
  }

  display({ generate = false, verified = false } = {}) {
    const approved = this.nodes.filter(n => this.state.approved[n.id]).map(n => n.id + '.md');
    console.log('当前变更：' + this.name + '\n已有确认：' + (approved.join('、') || '无'));
    if (this.state.promotion)
      return console.log('当前阶段：正在转入标准修复\n下一步：sdd-continue --standard' + this.target);
    const open = pending(this.nodes, this.state.approved);
    if (!open.length) return this.showProgress(verified);
    if (generate) {
      for (const node of open) {
        if (!exists(this.path(node.id))) write(this.path(node.id), template(node.id, this.state.kind), true);
      }
    }
    const missing = open.filter(n => !exists(this.path(n.id)));
    if (missing.length) {
      console.log('当前阶段：待生成 ' + missing.map(n => n.id + '.md').join('、') +
        '\n待审阅文件：无\n下一步：sdd-continue' + this.target + ' 生成当前稿');
      return;
    }
    const previous = this.shown;
    const entries = [];
    console.log('当前阶段：审' + open.map(n => labels[n.id]).join('、').replace(/、([^、]+)$/, '与$1'));
    if (this.state.kind === 'quick') console.log('流程：快速修复');
    if (this.invalidated.length) console.log('审批已失效：' + this.invalidated.join('、'));
    for (const node of open) {
      const text = read(this.path(node.id));
      const entry = this.reviewEntry(node, text);
      entries.push(entry);
      const { id, hash, body } = entry;
      console.log('待审阅文件：' + resolve(this.path(id)) + '\n当前稿 ' + hash.slice(0, 10));
      describeReview(body, this.state.reviewed?.[id] ?? previous.find(entry => entry.id === id)?.body);
      if (id === this.taskId) {
        try {
          const { waves } = tasks(text);
          if (waves.length) console.log('  执行批次：' + waves.map(batch => batch.map(t => t.id).join(' + ')).join(' → '));
        } catch (error) {
          console.log('  任务清单待修订：' + error.message);
        }
      }
    }
    console.log('下一步：' + (open[0].confirm
      ? '审阅后输入 sdd-continue' + this.target + '，确认当前稿并生成 ' + this.nodes.slice(1).map(n => n.id + '.md').join('、')
      : '有问题继续修改后重新运行 sdd-status' + this.target + '；没有问题运行 sdd-apply' + this.target + ' 校验并开工'));
    this.state.shown = entries;
    this.save();
  }

  advance() {
    const gate = this.nodes.find(n => n.confirm && !this.state.approved[n.id]);
    if (gate) {
      if (!exists(this.path(gate.id))) return this.display({ generate: true });
      const text = this.content(gate.id);
      const entry = this.reviewEntry(gate, text);
      this.requireShown([entry]);
      const problems = check(gate, text);
      if (problems.length) throw Error(problems.join('\n'));
      this.approve([entry]);
      // A template failure after this point must not cost the previous approval.
      this.save();
    }
    this.display({ generate: true });
  }
}
