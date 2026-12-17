import { parseArgs } from 'node:util';
import { projectRoot } from './project-root.mjs';
import { active, Change, create, listChanges } from './change.mjs';
import { deliver, verified } from './delivery.mjs';
import { exists, locked } from './files.mjs';
import { inspect } from './git.mjs';
import { impact } from './impact.mjs';

const usage = {
  new: '<name>  创建 Feature 需求首稿',
  fix: '<name> [--quick]  创建标准或一页纸修复稿',
  continue: '[--standard]  推进当前稿件，或将快速修复转入标准流程',
  apply: '批准已展示的稿件并授权 TDD 实现',
  status: '[--all]  显示摘要、审阅差异和下一步，或列出变更',
  verify: '检查任务证据和代码审查结论',
  impact: '[--standalone | <base>]  生成或检查影响报告',
  sync: '检查已验证版本和影响报告，合并规格并归档',
};

function run(cmd, input, options) {
  if (cmd === 'new' || cmd === 'fix') {
    const change = new Change(create(options.quick ? 'quick' : cmd, input));
    return change.display({ generate: true });
  }
  if (options.all) return listChanges();
  if (cmd === 'impact' && (input || options.standalone)) {
    return impact(inspect(input || 'HEAD'));
  }
  const name = options.change ?? active();
  if (!name) {
    if (cmd === 'impact') return impact(inspect());
    if (cmd === 'status') return console.log('当前没有变更。下一步：sdd-new <name> 或 sdd-fix <name>');
    throw Error('当前没有变更');
  }
  const change = new Change(name, options.change !== undefined);
  switch (cmd) {
    case 'impact': return impact(inspect(change.state.base || 'HEAD'), name, { quick: change.state.kind === 'quick', target: change.target });
    case 'status': return change.display({ verified: verified(change) });
    case 'continue':
      if (options.standard) return change.promote();
      if (!change.next) return change.display({ verified: verified(change) });
      return change.advance();
    case 'apply':
      change.apply();
      return change.display({ verified: verified(change) });
    case 'verify': return deliver(change, false);
    case 'sync': return deliver(change, true);
  }
}

export function main(cmd, args) {
  try {
    const creates = cmd === 'new' || cmd === 'fix';
    const help = 'sdd-' + cmd + ' ' + usage[cmd] + (creates ? '' : ' [--change <name>]') + ' [--project <root>]';
    if (args[0] === '--help' || args[0] === '-h') return console.log(help);
    if (cmd === 'new' && ['--update', '--uninstall'].includes(args[0]))
      throw Error('请使用 sdd update --from <source> 或 sdd uninstall');
    const options = { project: { type: 'string' } };
    if (!creates) options.change = { type: 'string' };
    if (cmd === 'fix') options.quick = { type: 'boolean' };
    if (cmd === 'status') options.all = { type: 'boolean' };
    if (cmd === 'continue') options.standard = { type: 'boolean' };
    if (cmd === 'impact') options.standalone = { type: 'boolean' };
    const { values, positionals } = parseArgs({ args, options, allowPositionals: true });
    const maxArgs = creates || cmd === 'impact' ? 1 : 0;
    if (positionals.length > maxArgs || (creates && !positionals[0]) || values.change === '' ||
        (values.change !== undefined && (values.all || values.standalone || positionals.length)) ||
        (values.standalone && positionals.length))
      throw Error('用法：' + help);
    process.chdir(projectRoot(values.project, { allowUninitialized: creates || cmd === 'status' }));
    console.log('项目根：' + process.cwd());
    if (cmd === 'status' && (values.all || !exists('sdd/.local'))) return run(cmd, undefined, values);
    locked(() => run(cmd, positionals[0], values));
  } catch (error) {
    console.error('sdd-' + cmd + ' · ' + error.message);
    process.exitCode = 1;
  }
}
