import { parseArgs } from 'node:util';
import { projectRoot } from './project-root.mjs';
import { active, Change, create } from './change.mjs';
import { deliver, verified } from './delivery.mjs';
import { exists, locked } from './files.mjs';
import { inspect } from './git.mjs';
import { impact } from './impact.mjs';

const usage = {
  new: '<name>  创建 Feature 需求首稿',
  fix: '<name>  创建 Bug Fix 的缺陷、设计与任务初稿',
  continue: '确认需求首稿并补齐其余稿件',
  apply: '校验三份文档并授权 TDD 实现',
  status: '显示当前阶段、待审阅文件、已有确认与下一步',
  verify: '检查任务证据和代码审查结论',
  impact: '[--standalone | <base>]  生成或检查影响报告',
  sync: '检查已验证版本和影响报告，合并规格并归档',
};

function run(cmd, input) {
  if (cmd === 'new' || cmd === 'fix') {
    const change = new Change(create(cmd, input));
    return change.display({ generate: true });
  }
  if (cmd === 'impact' && input) {
    return impact(inspect(input === '--standalone' ? 'HEAD' : input));
  }
  const name = active();
  if (!name) {
    if (cmd === 'impact') return impact(inspect());
    if (cmd === 'status') return console.log('当前没有变更。下一步：sdd-new <name> 或 sdd-fix <name>');
    throw Error('当前没有变更');
  }
  const change = new Change(name);
  switch (cmd) {
    case 'impact': return impact(inspect(change.state.base || 'HEAD'), name);
    case 'status': return change.display({ verified: verified(change) });
    case 'continue':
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
    const help = 'sdd-' + cmd + ' ' + usage[cmd] + ' [--project <root>]';
    if (args[0] === '--help' || args[0] === '-h') return console.log(help);
    if (cmd === 'new' && ['--update', '--uninstall'].includes(args[0]))
      throw Error('请使用 sdd update --from <source> 或 sdd uninstall');
    const options = { project: { type: 'string' } };
    if (cmd === 'impact') options.standalone = { type: 'boolean' };
    const { values, positionals } = parseArgs({ args, options, allowPositionals: true });
    args = values.standalone ? ['--standalone', ...positionals] : positionals;
    const required = cmd === 'new' || cmd === 'fix';
    const maxArgs = required || cmd === 'impact' ? 1 : 0;
    if (args.length > maxArgs || (required && !args[0]))
      throw Error('用法：' + help);
    process.chdir(projectRoot(values.project, { allowUninitialized: required || cmd === 'status' }));
    console.log('项目根：' + process.cwd());
    if (cmd === 'status' && !exists('sdd/.local')) return run(cmd);
    locked(() => run(cmd, args[0]));
  } catch (error) {
    console.error('sdd-' + cmd + ' · ' + error.message);
    process.exitCode = 1;
  }
}
