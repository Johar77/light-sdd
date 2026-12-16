#!/usr/bin/env node
import { exists, write } from './src/files.mjs';
import { hosts, skillBundle } from './src/skill-bundle.mjs';
import { version } from './src/package.mjs';

function install(host) {
  if (!Object.hasOwn(hosts, host)) throw Error('用法：node install-skills.mjs codex|claude|qoder');
  const planned = [];
  for (const [name, files] of skillBundle(version)) {
    for (const [file, body] of files) {
      const target = hosts[host] + '/skills/' + name + '/' + file;
      if (exists(target)) throw Error('已有同名文件，未安装：' + target);
      planned.push({ target, body });
    }
  }
  for (const { target, body } of planned) {
    write(target, body, true);
    console.log(target);
  }
}

try {
  install(process.argv[2]);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
