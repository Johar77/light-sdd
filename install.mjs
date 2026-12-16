#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { bootstrap } from './src/package.mjs';

try {
  const { values } = parseArgs({ options: {
    prefix: { type: 'string' },
    'dry-run': { type: 'boolean' },
    'add-path': { type: 'boolean' },
    help: { type: 'boolean', short: 'h' }
  } });
  if (values.help) console.log('node install.mjs [--prefix DIR] [--dry-run] [--add-path]');
  else bootstrap(values.prefix, values['dry-run'], values['add-path']);
} catch (error) {
  console.error(error.message);
  process.exitCode = error.exitCode ?? 1;
}
