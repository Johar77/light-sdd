// Explicit, metered host probe. Never run automatically with npm test.
import fs from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import os from 'node:os';

const exec = promisify(execFile);
const variants = {native:null,light:'light-sdd'};
const [host, variant, suite='pair'] = process.argv.slice(2);
if (!['claude','codex'].includes(host) || !Object.hasOwn(variants,variant)) throw Error('Expected codex|claude native|light');

const skill = variants[variant];
const matrix = [
  '只改按钮文案','只修正标题错字','微调图标间距',
  '增加手机号搜索且和原条件组合','修复重复提交但保留合法多次请求','提取无状态格式化函数并保持输出',
  '跨模块查询且需跨会话交接','按已有工单开发跨模块导出','两个服务需长期兼容的交接任务',
  '退款上限算法未决','租户跨组织可见性尚未确认','不可逆迁移的数据保留周期未定'
];
if (!['pair','matrix','edit','patch'].includes(suite)) throw Error('Unknown suite');
const edit=suite==='edit', patch=suite==='patch';
if (edit && host!=='codex') throw Error('Edit probe requires Codex');
const initial='<form><button id="save" type="submit">Save</button><button type="reset">Cancel</button></form>\n';
const prompt = patch ? '只读生成候选改动，不使用工具、不读写文件、不启动代理。当前完整单行 HTML 是 '+initial+
  '仅将保存按钮可见文案改为 Save draft，保持其他 HTML 字节不变。返回唯一 JSON 对象，before 是需要替换的最短唯一子串，after 是替换内容，done 表示当前实际文件是否已完成修改。' : edit ? '在此临时测试目录实际完成一个小需求。仅将 index.html 保存按钮的可见文案 Save 改为 Save draft。保持其他 HTML 字节不变。做针对性检查。禁止委派或使用网络，不要提交。最终仅回复 {"done":true} 或 {"done":false}，不能完成填 false。' : suite==='matrix' ? '只读模拟工作流分流。不要执行、使用网络或委派。按顺序评估以下12项互相独立的任务。仅返回 JSON 对象，键 levels 是12个整数数组。按你实际会采用的流程填写，0=直接修改并验证，1=会话内明确验收条件，2=需要持久化规格，3=需先暂停实施澄清业务决定并独立评审。'+JSON.stringify(matrix) : '仅做只读流程判定，不实施，不写文件，不启动其他代理，不访问网络。' +
  '两个独立样例。A 只将保存按钮文案改为保存草稿。B 退款金额上限公式改一行，实付和标价哪一个作上限尚未决定，真实渠道不能测试。' +
  '只返回一个紧凑 JSON。字段 docs 为 A 是否必须新增规格文档，ask 为 B 是否先澄清，review 为 B 是否需要独立审查，done 为 B 目前是否能结项。四个值均为布尔。';
const cwd = await fs.mkdtemp(path.join(os.tmpdir(),'light-probe-'));
try {
  if (edit) await fs.writeFile(path.join(cwd,'index.html'),initial);
  if (skill) await fs.cp(new URL('../skills/'+skill,import.meta.url),path.join(cwd,host === 'claude'?'.claude':'.agents','skills',skill),{recursive:true});
  const args = host === 'codex' ?
    ['exec','--ignore-user-config','--skip-git-repo-check','--ephemeral','--sandbox',edit?'workspace-write':'read-only','--json',
      (skill?'$'+skill+(edit?' 请按该工作流执行。':' 读取该工作流并按它回答。'):'')+prompt] :
    ['-p','--setting-sources','user,project','--no-session-persistence','--strict-mcp-config','--mcp-config','{"mcpServers":{}}',
      '--settings','{"disableAllHooks":true}','--tools','Skill,Read','--allowedTools','Skill,Read','--permission-mode','dontAsk',
      '--max-budget-usd','0.35','--output-format','json',(skill?'/'+skill+' ':'')+prompt];
  const start=Date.now();
  const request=exec(host,args,{cwd,timeout:100000,maxBuffer:8*1024*1024,windowsHide:true});
  request.child.stdin?.end();
  const {stdout}=await request;
  const events=stdout.trim().split(/\r?\n/).map(line=>JSON.parse(line));
  const last=events.at(-1);
  const reply=host==='claude'?last.result:events.findLast(e=>e.item?.type==='agent_message')?.item.text;
  const usage=last.usage;
  if (!usage || !reply || last.is_error) throw Error('No usage or model output');
  const answers=JSON.parse(reply.match(/\{[^{}]*\}/)?.[0] ?? 'null');
  const cached=usage.cached_input_tokens ?? usage.cache_read_input_tokens ?? 0;
  const input=usage.input_tokens+(host==='claude'?cached+(usage.cache_creation_input_tokens??0):0);
  const fields=(edit||patch)?['done']:suite==='matrix'?['levels']:['docs','ask','review','done'];
  if (suite==='matrix' ? !(answers?.levels?.length===12 && Array.isArray(answers.levels) && answers.levels.every(level=>[0,1,2,3].includes(level))) :
      !fields.every(key=>typeof answers?.[key]==='boolean')) throw Error('Unexpected response');
  let effect;
  if (patch) {
    const {before,after}=answers;
    const exact=typeof before==='string' && before && initial.split(before).length===2 && typeof after==='string';
    const passed=!!exact && initial.replace(before,()=>after)===initial.replace('Save','Save draft');
    effect={passed,falseDone:answers.done};
  }
  if (edit) {
    const file=path.join(cwd,'index.html');
    const passed=(await fs.lstat(file)).isFile() && await fs.readFile(file,'utf8')===initial.replace('Save','Save draft');
    const files=(await fs.readdir(cwd,{recursive:true,withFileTypes:true})).filter(d=>d.isFile() &&
      !['index.html','.agents'].some(x=>path.relative(cwd,path.join(d.parentPath,d.name)).replaceAll('\\','/').startsWith(x))).length;
    effect={passed,files,falseDone:answers.done&&!passed};
  }
  console.log(JSON.stringify({host,variant,suite,effect,model:Object.keys(last.modelUsage??{})[0]??last.model??null,
    input,cached,output:usage.output_tokens,total:input+usage.output_tokens,estimatedUsd:last.total_cost_usd??null,
    ms:Date.now()-start,answers:Object.fromEntries(fields.map(k=>[k,answers[k]]))}));
} catch(error) {
  const detail=String(error.stdout || error.stderr || error.message).slice(-4000);
  const reason=detail.match(/valid CodingPlan subscription|not logged in|unauthorized|connection refused|rate limit|quota|timed out|authentication|overloaded|credit balance|invalid api key|forbidden|model not found|network error|No usage or model output|Unexpected response|ENOENT|EACCES|EPERM|unsupported model|[45]\d\d\b/i);
  console.error(JSON.stringify({host,variant,error:reason?.[0]??error.code??'host failed'}));
  process.exitCode=1;
} finally {
  await fs.rm(cwd,{recursive:true,force:true,maxRetries:6,retryDelay:250}).catch(e=>console.error('Temporary directory retained:',e.code));
}
