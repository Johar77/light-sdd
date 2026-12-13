import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import pkg from '../package.json' with {type:'json'};
const root=fileURLToPath(new URL('../',import.meta.url));
const output=path.join(root,'dist');
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'light-release-'));
const run=(bin,args,cwd=dir)=>execFileSync(bin,args,{cwd,encoding:'utf8',windowsHide:true,timeout:90000});
const npm=(args,cwd)=>run(process.execPath,[process.env.npm_execpath,...args],cwd);
try {
  await fs.mkdir(output,{recursive:true});
  const [packed]=JSON.parse(npm(['pack','--json','--ignore-scripts','--pack-destination',dir],root));
  assert.equal(packed.version,pkg.version);
  const archive=path.join(dir,packed.filename);
  const python=process.platform==='win32'?'python':'python3';
  const zip=pkg.name+'-'+pkg.version+'.zip';
  run('tar',['-xf',archive]);
  run(python,['-c',`import pathlib,zipfile,sys
with zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED) as z:
 for f in sorted(pathlib.Path('package').rglob('*')):
  if f.is_file(): z.write(f,pathlib.Path('light-sdd')/f.relative_to('package'))
with zipfile.ZipFile(sys.argv[1]) as z:
 assert z.testzip() is None
 z.extractall('expanded')`,zip]);
  npm(['install','--prefix',path.join(dir,'app'),'--no-audit','--no-fund','--offline','--ignore-scripts',archive]);
  const builds=['expanded/light-sdd','app/node_modules/light-sdd'];
  for(const build of builds) {
    const cli=path.join(dir,build,'bin/light-sdd.mjs');
    assert.equal(run(process.execPath,[cli,'--version']).trim(),pkg.version);
    for (const host of ['codex','claude']) {
      const project=await fs.mkdtemp(path.join(dir,'project-'));
      const task=mode=>JSON.parse(run(process.execPath,[cli,mode,'--project',project,'--host',host]));
      const {target}=task('install');
      assert.ok(task('doctor').healthy);
      assert.equal(task('upgrade').action,'noop');
      for(const item of packed.files.filter(f=>f.path.startsWith('skills/light-sdd/'))) {
        const file=item.path.slice('skills/light-sdd/'.length);
        assert.deepEqual(await fs.readFile(path.join(target,file)),await fs.readFile(path.join(root,item.path)));
      }
      assert.ok(task('uninstall').changed);
    }
  }
  const hashes=[];
  for (const file of [zip,packed.filename]) {
    const bytes=await fs.readFile(path.join(dir,file));
    hashes.push(createHash('sha256').update(bytes).digest('hex')+'  '+file);
    await fs.writeFile(path.join(output,file),bytes);
  }
  await fs.writeFile(path.join(output,'SHA256SUMS'),hashes.join('\n')+'\n');
  console.log('Verified ZIP and offline npm install for Codex and Claude Code.\n'+hashes.join('\n'));
} finally {
  await fs.rm(dir,{recursive:true,force:true});
}
