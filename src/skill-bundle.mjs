import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

const directory = fileURLToPath(new URL('../skills/', import.meta.url));
export const hosts = { codex: '.agents', claude: '.claude', qoder: '.qoder' };
export const retiredSkills = ['sdd-debug', 'sdd-tdd'];

export function skillBundle(version, source = directory) {
  const skills = new Map();
  for (const name of readdirSync(source)) {
    if (!/^sdd-[a-z-]+$/.test(name)) continue;
    if (retiredSkills.includes(name)) throw Error('内部阶段不能作为 Skill 发布：' + name);
    const dir = join(source, name);
    if (!lstatSync(dir).isDirectory()) throw Error('Skill 来源必须是实体目录：' + dir);
    const files = new Map();
    for (const item of readdirSync(dir, { recursive: true, withFileTypes: true })) {
      const file = join(item.parentPath, item.name);
      if (item.isSymbolicLink()) throw Error('Skill 来源包含链接：' + file);
      if (item.isFile()) files.set(relative(dir, file), readFileSync(file));
    }
    const body = files.get('SKILL.md')?.toString('utf8') ?? '';
    const header = body.replaceAll('\r\n', '\n').match(/^---\n[\s\S]+?(?=\n---(?:\n|$))/)?.[0] ?? '';
    if (!header.startsWith('---\n') || header.match(/^name: (.+)$/m)?.[1] !== name ||
        header.match(/^metadata:\n  version: "([^"]+)"$/m)?.[1] !== version ||
        !/^description: .+/m.test(header)) throw Error('Skill 元数据不匹配：' + name);
    skills.set(name, files);
  }
  for (const name of ['new','fix','continue','status','apply','verify','impact','sync','explore']) {
    if (!skills.has('sdd-' + name)) throw Error('缺少 Skill：sdd-' + name);
  }
  for (const [name, files] of skills) {
    const body = files.get('SKILL.md').toString('utf8');
    for (const [, dependency] of body.matchAll(/\.\.\/(sdd-[a-z-]+)\/SKILL\.md/g)) {
      if (!skills.has(dependency)) throw Error(name + ' 缺少依赖：' + dependency);
    }
  }
  const tdd = join('references', 'tdd.md');
  if (!skills.get('sdd-apply').get(tdd)?.toString('utf8').trim()) throw Error('sdd-apply 缺少 TDD 指引：' + tdd);
  return skills;
}
