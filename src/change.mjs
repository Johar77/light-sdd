import { resolve } from 'node:path';
import { mkdirSync, readdirSync } from 'node:fs';
import { exists, local, optional, read, safe, template, write } from './files.mjs';
import { digest, slug } from './markdown.mjs';
import { planningBase } from './git.mjs';
import { workflow, ready, scope, tasks, validate } from './workflow.mjs';

const activeFile = local + '/active';
const ledger = name => local + '/' + name + '.json';
const folder = name => 'sdd/changes/' + name;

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
    if (this.next) throw Error('未确认 ' + this.next.id + '.md，请先运行 sdd-status 查看待审阅稿件');
    this.state.application = this.approvalStamp;
    this.save();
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
    if (!this.next) return this.showProgress(verified);
    const { id } = this.next;
    const file = this.path(id);
    if (!exists(file)) {
      if (!generate) {
        console.log('当前阶段：待生成 ' + id + '.md\n待审阅文件：无\n下一步：sdd-continue 生成当前稿');
        return;
      }
      write(file, template(id, this.state.kind), true);
    }
    const phase = { requirements: '审首稿（需求）', bugfix: '审首稿（缺陷）', design: '审设计', task: '审任务' };
    const next = this.nodes[this.nodes.indexOf(this.next) + 1];
    const text = read(file);
    this.state.shown = { id, hash: digest(text) };
    this.save();
    console.log('当前阶段：' + phase[id] + '\n待审阅文件：' + resolve(file));
    console.log('下一步：审阅后输入 sdd-continue，确认当前稿并' + (next ? '生成 ' + next.id + '.md' : '进入待开工'));
    console.log('当前稿 ' + this.state.shown.hash.slice(0, 10) + '\n' + text);
  }

  advance() {
    const node = this.next;
    if (!node) return this.display();
    if (!exists(this.path(node.id))) return this.display({ generate: true });
    const text = this.content(node.id);
    const { shown } = this.state;
    if (!shown || shown.id !== node.id || shown.hash !== digest(text)) {
      this.display();
      throw Error('版本已变化，本次只展示，请审阅后重新确认');
    }
    validate(node, text);
    this.state.approved[node.id] = digest(scope(node.id, text));
    delete this.state.shown;
    // A template failure after this point must not cost the previous approval.
    this.save();
    this.display({ generate: true });
  }
}
