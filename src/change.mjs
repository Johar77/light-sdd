import { resolve } from 'node:path';
import { mkdirSync, readdirSync } from 'node:fs';
import { exists, local, optional, read, safe, template, write } from './files.mjs';
import { digest, slug } from './markdown.mjs';
import { planningBase } from './git.mjs';
import { workflow, pending, ready, scope, tasks, check } from './workflow.mjs';

const activeFile = local + '/active';
const ledger = name => local + '/' + name + '.json';
const folder = name => 'sdd/changes/' + name;
const labels = { requirements: '首稿（需求）', bugfix: '首稿（缺陷）', design: '设计', task: '任务' };

export function active() {
  const selected = optional(activeFile).trim();
  if (selected && exists(folder(slug(selected)))) return selected;
  if (!exists('sdd/changes')) return null;
  const names = readdirSync('sdd/changes', { withFileTypes: true }).filter(entry => entry.isDirectory());
  if (names.length > 1) throw Error('缺少当前变更记录，请恢复 sdd/.local/active');
  return names.length ? slug(names[0].name) : null;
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
    name, kind, base, specs: snapshots(), approved: {}, application: null, previous: active(),
  };
  mkdirSync(safe(folder(name)), { recursive: true });
  write(ledger(name), JSON.stringify(state, null, 2), true);
  write(activeFile, name);
  return name;
}

export function closeChange(state) {
  const previous = state.previous && slug(state.previous);
  write(activeFile, previous && exists(folder(previous)) ? previous : '');
}

export class Change {
  constructor(name) {
    this.name = slug(name);
    this.folder = folder(this.name);
    this.ledger = ledger(this.name);
    if (!exists(this.ledger)) throw Error('缺少本地审批记录：' + this.ledger);
    this.state = JSON.parse(read(this.ledger));
    if (this.state.name !== name || !['new', 'fix'].includes(this.state.kind))
      throw Error('审批记录不匹配：' + name);
    this.nodes = workflow(this.state.kind);
    this.reconcile();
  }

  path(id) { return this.folder + '/' + id + '.md'; }
  content(id) { return optional(this.path(id)); }

  save() {
    const data = JSON.stringify(this.state, null, 2);
    if (data !== read(this.ledger)) write(this.ledger, data);
  }

  // Invalidating a document never removes its content or downstream work.
  reconcile() {
    let stale = false;
    for (const { id } of this.nodes) {
      const approval = this.state.approved[id];
      if (!approval) stale = true;
      if (!stale) {
        try { stale = approval !== digest(scope(id, this.content(id))); }
        catch { stale = true; } // A deleted or malformed task file must be reviewable again.
      }
      if (stale && approval) {
        delete this.state.approved[id];
        delete this.state.shown;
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
    return Boolean(this.state.application && this.state.application === this.approvalStamp);
  }

  apply() {
    const open = this.nodes.filter(n => !this.state.approved[n.id]);
    const failures = open
      .map(n => [n, check(n, this.content(n.id))])
      .filter(([, problems]) => problems.length);
    if (failures.length)
      throw Error(failures.map(([n, problems]) => n.id + '.md：' + problems.join('；')).join('\n'));
    const stamps = open.map(n => {
      this.state.approved[n.id] = digest(scope(n.id, this.content(n.id)));
      return n.id + '.md ' + this.state.approved[n.id].slice(0, 10);
    });
    delete this.state.shown;
    this.state.application = this.approvalStamp;
    this.save();
    if (stamps.length) console.log('本次批准：' + stamps.join('、'));
  }

  showProgress(verified) {
    if (!this.applied) {
      console.log('当前阶段：待开工\n待审阅文件：无\n下一步：sdd-apply');
      return;
    }
    const { items } = tasks(this.content('task'));
    const pending = items.filter(i => !i.done);
    const phase = verified ? '已验证' : pending.length ? 'TDD 实现' : 'TDD 完成，待验证';
    console.log('当前阶段：' + phase);
    console.log('待审阅文件：无');
    console.log('基线：' + (this.state.base || 'HEAD'));
    console.log('任务进度：' + (items.length - pending.length) + '/' + items.length);
    if (pending.length) console.log('剩余任务：\n' + pending.map(i => i.text).join('\n'));
    const next = verified ? 'sdd-sync（自动检查影响范围）'
      : pending.length ? '继续执行未完成的任务' : 'sdd-verify';
    console.log('下一步：' + next);
  }

  display({ generate = false, verified = false } = {}) {
    const approved = this.nodes.filter(n => this.state.approved[n.id]).map(n => n.id + '.md');
    console.log('当前变更：' + this.name + '\n已有确认：' + (approved.join('、') || '无'));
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
        '\n待审阅文件：无\n下一步：sdd-continue 生成当前稿');
      return;
    }
    const texts = open.map(n => read(this.path(n.id)));
    this.state.shown = open.map((n, index) => ({ id: n.id, hash: digest(texts[index]) }));
    this.save();
    console.log('当前阶段：审' + open.map(n => labels[n.id]).join('、').replace(/、([^、]+)$/, '与$1'));
    open.forEach((n, index) => console.log('待审阅文件：' + resolve(this.path(n.id)) +
      '\n当前稿 ' + this.state.shown[index].hash.slice(0, 10)));
    console.log('下一步：' + (open[0].confirm
      ? '审阅后输入 sdd-continue，确认当前稿并生成 ' + this.nodes.slice(1).map(n => n.id + '.md').join('、')
      : '有问题继续修改后重新运行 sdd-status；没有问题运行 sdd-apply 校验并开工'));
    for (const text of texts) console.log(text);
  }

  advance() {
    const gate = this.nodes.find(n => n.confirm && !this.state.approved[n.id]);
    if (gate) {
      if (!exists(this.path(gate.id))) return this.display({ generate: true });
      const text = this.content(gate.id);
      const shown = [this.state.shown].flat().find(entry => entry?.id === gate.id);
      if (!shown || shown.hash !== digest(text)) {
        this.display();
        throw Error('版本已变化，本次只展示，请审阅后重新确认');
      }
      const problems = check(gate, text);
      if (problems.length) throw Error(problems.join('\n'));
      this.state.approved[gate.id] = digest(scope(gate.id, text));
      delete this.state.shown;
      // A template failure after this point must not cost the previous approval.
      this.save();
    }
    this.display({ generate: true });
  }
}
