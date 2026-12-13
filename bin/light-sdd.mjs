#!/usr/bin/env node
import { manage } from './manage.mjs';
import pkg from '../package.json' with { type:'json' };

const [mode, ...args] = process.argv.slice(2);
const checks = ['plan','create','checkpoint','discover','baseline','collect','verdict','record','inspect',
  'sync-preview','sync-apply','batch-preview','batch-apply','batch-resume'];
try {
  if (!mode || mode === '--help' || mode === 'help') {
    console.log('Light SDD ' + pkg.version + '\n' +
      'light-sdd <install|upgrade|doctor|rollback|uninstall> --host <codex|claude> [--project PATH] [--dry-run]\n' +
      'rollback requires --backup ID. Modified installations require --expect SHA256 from doctor.\n' +
      'Workflow commands accept one JSON object on stdin:\n' + checks.join(', '));
  } else if (mode === '--version' || mode === '-v') console.log(pkg.version);
  else if (checks.includes(mode) && !args.length) await import('../skills/light-sdd/scripts/check.mjs');
  else {
    const options = {};
    while (args.length) {
      const flag = args.shift();
      if (!['--host','--project','--backup','--expect','--dry-run'].includes(flag) || Object.hasOwn(options, flag)) throw Error('Unknown or repeated option: '+flag);
      const value = flag === '--dry-run' ? true : args.shift();
      if (!value || value.toString().startsWith('--')) throw Error('Missing value for '+flag);
      options[flag] = value;
    }
    const result = await manage(mode, options);
    console.log(JSON.stringify(result,null,2));
    if (mode === 'doctor' && !result.healthy) process.exitCode = 3;
  }
} catch (err) {
  console.error(JSON.stringify({error:err.message}));
  process.exitCode = 2;
}
