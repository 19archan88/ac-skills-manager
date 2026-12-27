import {diagnose} from './health.mjs';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import {inventory} from './inventory.mjs';

const key=p=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
function within(p,base){
 const rel=path.relative(base,p);
 return !!rel&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);
}
function userEntry(file){
 const alias=path.join(os.homedir(),'.codex','skills',path.basename(path.dirname(file)),'SKILL.md');
 try{return key(fs.realpathSync(alias))===key(fs.realpathSync(file));}
 catch{return false;}
}
export function scopeFor(file,project){
 if(!file||!path.isAbsolute(file))return '范围待核';
 const home=os.homedir();
 if(within(file,path.join(home,'.codex/skills/.system')))return '系统内置';
 if(within(file,path.join(home,'.codex/plugins/cache')))return '平台托管';
 for(const folder of ['.agents/skills','.codex/skills']){
  if(within(file,path.join(home,folder)))return '全局级';
  if(project&&path.isAbsolute(project)&&within(file,path.join(project,folder)))return '项目级';
 }
 return userEntry(file)?'全局级':'范围待核';
}

// Read only verified entry points. Never execute a managed skill during assessment.
export function inspectSkills(view,roots,records=[],options={}){
 if(!Array.isArray(roots)||!roots.length)throw Error('VERIFIED_ROOTS_REQUIRED');
 const scan=inventory({roots,extendedReferences:true});
 for(const reason of options.gaps||[])scan.gaps.push({reason});
 const entries=new Map(scan.entries.map(e=>[key(e.path),e]));
 const archive=new Map(records.map(r=>[r.id,r.data]));
 const findings=[];

 const alerts=[],examples=[],conflicts=[],uncertain=[],unavailable=[];
 const links=[];

 function add(title,list,advice,area,impact,severity='notice'){
  if(list.length)findings.push({title,items:[...new Set(list)],advice,area,impact,severity});
 }
 const restricted=[],recheck=[];
 const missing=[],hidden=[],versions=[],changed=[],unknown=[],limits=[],unread=[],invalid=[],duplicates=[],overlap=[];
 const names=new Map(),descriptions=new Map(),sizes=[];
 let hashed=0;
 for(const skill of view.skills){
  const file=skill.location;
  const entry=file&&entries.get(key(file));
  skill.install_scope=scopeFor(file,view.scope?.project);
  if(skill.install_scope==='范围待核')unknown.push(skill.name);
  if(!entry||entry.read_state!=='read'){
   const partial=entry?.read_state==='partial';
   (partial?invalid:missing).push(skill.name);
   skill.health=diagnose(entry,null,scan.observed_at,partial?'invalid':'missing');
   skill.visible=false;
   skill.visibility_known=false;
   continue;
  }
  skill.visible=false;
  skill.visibility_known=false;
  const known=roots.find(r=>key(r.path)===key(path.dirname(file)));
  if(typeof known?.visible==='boolean'){
   skill.visible=known.visible;skill.visibility_known=true;
  }
  const malformed=entry.parse_warnings.length||entry.name!==skill.name;
  if(malformed)invalid.push(skill.name);
  const required=options.required?.[entry.main_file_sha256];
  const broken=Array.isArray(required)&&entry.reference_baseline.files.some(f=>f.error==='ENOENT'&&required.includes(f.relative_path));
  const health=skill.health=diagnose(entry,known,scan.observed_at,broken?'missing':malformed?'invalid':null);
  if(health.label==='使用受限')restricted.push(skill.name);
  if(health.level==='notice'){
   if(known?.health||skill.visible)recheck.push(skill.name);
   else (skill.visibility_known?hidden:uncertain).push(skill.name);
  }
  const old=archive.get(skill.record_id);
  const observed=entry.declarations?.version;
  if(observed&&skill.version!==observed)versions.push(skill.name+' · 档案 '+(skill.version||'未记录')+'，文件 '+observed);
  if(old?.last_comparison?.current_sha256&&old.last_comparison.current_sha256!==entry.main_file_sha256)changed.push(skill.name);
  const excerpt=entry.body_excerpt||'';
  if(/(?:curl|wget)\b[^\n]{1,250}\|\s*(?:sh|bash|powershell)\b/i.test(excerpt)){
   alerts.push(skill.name+' · 入口片段包含下载后执行的管道示例，需结合上下文核对');
  }
  if(skill.install_scope==='全局级'&&view.scope?.project&&within(file,view.scope.project)){
   links.push(skill.name);
  }
  const refs=entry.reference_baseline;
  if(refs.candidate_limit_reached)limits.push(skill.name);
  for(const f of refs.files){
   if(f.state!=='hashed'){
    const example=f.error==='ENOENT'&&options.examples?.[entry.main_file_sha256]?.includes(f.relative_path);
    (example?examples:unread).push(skill.name+' · '+f.relative_path);continue;
   }
   hashed++;
   const prior=old?.evidence?.files?.find(x=>x.path===f.path);
   if(prior?.sha256&&prior.sha256!==f.sha256)changed.push(skill.name+' · '+f.relative_path);
  }
  if(names.has(entry.name))duplicates.push(entry.name);
  names.set(entry.name,true);
  const description=(entry.description||'').trim();
  if(description&&descriptions.has(description))overlap.push(descriptions.get(description)+' / '+entry.name);
  descriptions.set(description,entry.name);
  if(skill.visible)sizes.push({name:entry.name,chars:Array.from(entry.name+' '+description).length});
 }
 for(const [from,to,,,meta] of view.relations||[]){
  if(['overlaps','conflicts_with'].includes(meta?.relation)){
   const label=id=>view.skills.find(s=>s.id===id)?.name;
   if(label(from)&&label(to))(meta.relation==='conflicts_with'?conflicts:overlap).push(label(from)+' / '+label(to));
  }
 }
 for(const e of scan.entries)if(e.read_state==='read'&&Array.isArray(options.required?.[e.main_file_sha256])){
  for(const f of e.reference_baseline.files)if(f.error==='ENOENT'&&options.required[e.main_file_sha256].includes(f.relative_path))unavailable.push(e.name+' · '+f.relative_path);
 }
 const extra=scan.entries.filter(e=>!view.skills.some(s=>s.location&&key(s.location)===key(e.path))).map(e=>e.name||path.basename(path.dirname(e.path)));
 add('缺少已确认的必需文件',unavailable,'先暂停相关操作，从可信的原版补齐文件后再检测。','完整性','依赖这些文件的功能无法正常运行。','critical');
 add('有下载后直接运行的命令',alerts,'运行前先检查下载来源、命令用途和权限。','安全与权限','文字可能是示例，尚未执行。','warning');
 add('全局入口指向本项目',links,'如果仅在本项目使用，可在备份后考虑改为项目级。','范围','移动这个项目可能影响其他项目。');
 add('入口读取待核',missing,'先检查安装目录和读取权限，暂时保留记录。','完整性','这次读不到技能说明，相关功能可能无法使用。','critical');
 add('技能名称或说明格式有疑问',invalid,'核对技能文件开头的名称和说明。','完整性','智能体可能无法正确识别技能。','warning');
 add('文件发生变化',changed,'先核对更新来源和新增权限，再决定是否接受变更。','安全与权限','与上次记录不同，正常更新也会引起变化。');
 add('版本记录不一致',versions,'核对实际安装版本，再更新管理记录。','版本','按旧版本提供的建议可能不准确。');
 add('发现新增入口',extra,'先核实来源和安装位置，再纳入管理。','范围','这些文件尚未计入左侧已管理数量。');
 add('多个技能同名',duplicates,'比较来源、版本和生效位置，确定是否需要并存。','重复与冲突','调用时可能选错版本。','warning');
 add('已记录的功能冲突',conflicts,'先确定当前任务要用哪一个，避免同时启用。','重复与冲突','特定场景下可能相互干扰。','warning');
 add('有些技能用途相近',overlap,'比较任务分工、输入和输出，无需急着删除。','重复与冲突','用途相近不一定完全重复。');
 add('使用受限',restricted,'打开技能详情核对启用意图、依赖和权限，再决定是否调整。','可用性','当前条件不足，可能影响使用。','warning');
 add('健康依据待核',recheck,'在当前智能体中重新核对宿主清单、策略和运行条件。','可用性','证据过期、不完整或与当前文件不符。');
 add('会话入口待核',hidden,'如果需要用到这些技能，请在新会话里再看一次技能清单。暂时无需重装。','可用性','电脑上能找到它们，但核对的会话清单里没有列出，可能无法直接调用。');
 add('无法确认会话可见性',uncertain,'下次调用小管家时核对当前会话清单。','可用性','本次没有收到这些技能的可见性信息。');
 add('安装范围不明确',unknown,'核对安装来源和所在项目。','范围','还不能确定哪些项目可以调用。');
 if(limits.length||unread.length)add('部分文档未能核对',[
  ...limits.map(s=>s+' · 引用超过检查上限'),...unread.filter(x=>!unavailable.includes(x))
 ],'用到相关功能前，确认这些文件是否必需。','完整性','可能是文档示例，也可能是未找到的文件。');
 if(scan.gaps.length)add('有些位置未能检查',scan.gaps.map(x=>x.reason||'读取受限'),'检查目录是否还在及当前用户的读取权限。','完整性','检查结果只涵盖可读取的位置。');
 const rank={critical:0,warning:1,notice:2};
 findings.sort((a,b)=>rank[a.severity]-rank[b.severity]);
 sizes.sort((a,b)=>b.chars-a.chars);
 const chars=sizes.reduce((n,x)=>n+x.chars,0);
 const setKey=JSON.stringify(sizes.map(s=>s.name).sort());
 const prior=options.previous;
 const complete=!missing.length&&!recheck.length&&!uncertain.length&&!scan.gaps.length&&!invalid.length&&!extra.length;
 const delta=complete&&prior?.complete&&prior.setKey===setKey&&Number.isSafeInteger(prior.chars)?chars-prior.chars:null;
 const comparison=delta===null?'没有可比记录':delta===0?'与上次相同':'比上次'+(delta>0?'增加':'减少')+Math.abs(delta)+' 字符';
 const advice=!complete||!sizes.length?'可见清单不完整，先核对范围。':delta>0?'先检查最近增加的说明，保留必要的调用条件。':'没有足够证据表明占用过高，暂不建议精简。';
 const startup={chars,setKey,complete,delta,comparison,advice};
 const health={};
 for(const s of view.skills)health[s.health.label]=(health[s.health.label]||0)+1;
 const report={health,startup,examples,visibilityAt:options.visibilityAt||(roots.some(r=>typeof r.visible==="boolean")?scan.observed_at:null),
  at:scan.observed_at,findings,hashed,entries:scan.entries.length,
  coverage:options.coverage||'仅核对已提供的入口',
  scopes:[...new Set(view.skills.map(s=>s.install_scope))],
  chars,largest:sizes.slice(0,3),
  visible:sizes.length,limited:limits,unresolved:unread,limits:limits.length,unread:unread.length
 };
 view.checkup=report;
 view.snapshot_date=scan.observed_at;
 view.coverage=report.coverage;
 return view;
}

