#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { projectRoot } from '../src/project-root.mjs';
import { manageSkills, diagnose } from '../src/skills.mjs';
import { maintain, buildInfo } from '../src/package.mjs';

const help = `Light SDD
sdd setup [--host codex]                 用户级安装
sdd init [--host codex,claude,qoder] [--guide] [--project ROOT]
sdd doctor [--project ROOT] [--host HOST] [--json]
sdd update --from SOURCE_DIR_OR_TGZ
sdd uninstall
sdd update|uninstall --skills --scope user|project [--host HOST] [--project ROOT]
写操作支持 --dry-run。安装可用 --copy 强制复制，--adopt 认领完全一致的旧文件。项目独立安装可用 --local。
sdd --version`;

function main([action, ...args]) {
  if (!action || ['-h','--help'].includes(action) || args.includes('--help')) return console.log(help);
  if (action === '--version') return console.log(buildInfo());
  const allowed = {
    setup: ['host','copy','adopt'], init: ['host','project','guide','copy','local','adopt'],
    doctor: ['host','project','json'],
    update: ['skills','scope','host','project','from'],
    uninstall: ['skills','scope','host','project']
  };
  if (!Object.hasOwn(allowed, action)) throw Error(help);
  const options = {};
  for (const key of allowed[action]) {
    options[key] = { type: ['host','scope','project','from'].includes(key) ? 'string' : 'boolean' };
  }
  if (action !== 'doctor') options['dry-run'] = { type: 'boolean' };
  const { values } = parseArgs({ args, options });
  const dry = values['dry-run'];
  if (['update','uninstall'].includes(action) && !values.skills) {
    if (values.host != null || values.scope != null || values.project != null ||
        (action === 'update' && !values.from)) throw Error(help);
    try {
      return maintain(values.from, dry);
    } catch (error) {
      error.exitCode ??= 1;
      throw error;
    }
  }
  const hosts = [...new Set((values.host ?? 'codex').split(','))];
  if (hosts.some(host => !['codex','claude','qoder'].includes(host))) throw Error(help);
  if (action === 'doctor') return diagnose(values, hosts);
  const scope = values.scope ?? (action === 'setup' ? 'user' : 'project');
  if (values.from != null || (values.skills && !values.scope) || !['user','project'].includes(scope)
      || (scope === 'user' && values.project != null)) throw Error(help);
  const project = scope === 'project' ? projectRoot(values.project) : null;
  manageSkills({ ...values, action, hosts, project, scope, dry });
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error('sdd · ' + error.message);
  process.exitCode = error.exitCode ?? 2;
}
