#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { exists, write } from './src/files.mjs';

const hosts = new Map([['codex', '.agents'], ['claude', '.claude'], ['qoder', '.qoder']]);
const skills = ['new', 'fix', 'continue', 'debug', 'tdd', 'verify', 'impact', 'sync'];

function install(host) {
  const folder = hosts.get(host);
  if (!folder) throw Error('用法：node install-skills.mjs codex|claude|qoder');
  const planned = [];
  for (const id of skills) {
    const path = 'skills/sdd-' + id + '/SKILL.md';
    const body = readFileSync(new URL(path, import.meta.url), 'utf8');
    const target = folder + '/' + path;
    if (exists(target)) throw Error('已有同名文件，未安装：' + target);
    planned.push({ target, body });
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
