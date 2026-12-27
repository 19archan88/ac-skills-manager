import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const key=p=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
const day=86400000;
function regular(file,limit){
 const st=fs.lstatSync(file);
 if(!st.isFile()||st.size>limit||key(file)!==key(fs.realpathSync(file)))throw Error('UNSAFE_FILE');
 return fs.readFileSync(file);
}

// Only accept the simple, unambiguous policy block. No evaluation of managed YAML.
function policy(dir){
 const agents=path.join(dir,'agents'),file=path.join(agents,'openai.yaml');
 try{
  try{const st=fs.lstatSync(agents);if(!st.isDirectory()||st.isSymbolicLink())return null;}
  catch(e){return e.code==='ENOENT'?{digest:'absent',mode:'default'}:null;}
  const bytes=regular(file,65536);
  const lines=new TextDecoder('utf8',{fatal:true}).decode(bytes).split(/\r?\n/)
   .map(x=>x.replace(/(^|\s)#.*$/,'').trimEnd()).filter(Boolean);
  const result={digest:hash(bytes),mode:'default'};
  if(!lines.some(l=>l.includes('allow_implicit_invocation')))return result;
  const index=lines.indexOf('policy:');
  if(index<0||lines.filter(l=>/policy\s*['"]?\s*:/.test(l)).length!==1||
    lines.filter(l=>l.includes('allow_implicit_invocation')).length!==1||
    lines.some(l=>/^(---|\.\.\.|\t)|<<:/.test(l)))return null;
  const m=/^ +allow_implicit_invocation: +(true|false)$/.exec(lines[index+1]||'');
  if(!m||/^\s/.test(lines[index+2]||''))return null;
  return {...result,mode:m[1]==='false'?'manual':'auto'};
 }catch(e){return e.code==='ENOENT'?{digest:'absent',mode:'default'}:null;}
}

// Adapter input comes from the host, never from a skill's prose or a name match.
export function hostEvidence(dir,listing,{at=new Date().toISOString(),condition,requestedOff=false}={}){
 const file=path.join(dir,'SKILL.md');
 const hits=listing.filter(x=>typeof x.path==='string'&&path.isAbsolute(x.path)&&key(x.path)===key(file));
 if(hits.length>1||hits.length&&typeof hits[0].enabled!=='boolean')return null;
 const p=policy(dir);
 if(!p)return null;
 return {file,at,main:hash(regular(file,1048576)),policy:p.digest,
  enabled:hits[0]?.enabled??null,condition,requestedOff};
}

export function diagnose(entry,root,now,issue){
 const p=entry?.read_state==='read'?policy(path.dirname(entry.path)):null;
 const raw=root?.health;
 const age=Date.parse(now)-Date.parse(raw?.at);
 const proof=raw&&p&&typeof raw.file==='string'&&path.isAbsolute(raw.file)&&key(raw.file)===key(entry.path)&&
  raw.main===entry.main_file_sha256&&raw.policy===p.digest&&age>=0&&age<=day?raw:null;
 const listed=root?.visible,enabled=proof?.enabled,condition=proof?.condition;
 const session=listed===true?'会话已列出':listed===false?'会话未列出':'没有会话清单';
 const mode=p?.mode==='manual'?'仅显式调用':p?.mode==='auto'?'允许自动调用':p?'默认策略':'策略待核';
 const host=enabled===true?'宿主已启用':enabled===false?'宿主已停用':proof?'宿主清单未列出':'未单独核对启用开关';
 const facts=[issue?'入口或依赖异常':'入口可读',session,host,mode,
  condition==='blocked'?'缺少必需条件':condition==='gated'?'功能开关未开放':condition==='ready'?'已核对运行条件':'未实测业务运行'];
 const result=(label,reason,level='normal')=>({label,reason,level,facts,at:proof?.at||null});
 const pending=why=>result('待核实',why,'notice');
 if(issue)return result(issue==='invalid'?'待核实':'加载异常',
  issue==='invalid'?'检查名称和说明格式。':'检查入口文件和必需依赖，恢复后再检测。',issue==='invalid'?'warning':'critical');
 if(!p||raw&&!proof)return pending('调用策略无法确认，或宿主证据过期、文件已变化。请重新核对。');
 if(condition==='blocked')return result('使用受限','缺少已确认的运行条件，先核对依赖或权限。','warning');
 if(enabled===false){
  if(proof.requestedOff===true&&listed!==true)return result('主动停用','与已确认的停用决定一致，无需恢复。');
  return result('使用受限','宿主已停用，需核对停用意图及会话清单。','warning');
 }
 if(condition==='gated'){
  if(enabled===null&&listed!==true)return result('条件未开放','已核实依赖的宿主功能'+(/^[a-z_]{1,50}$/.test(root.featureGate?.name||'')?' '+root.featureGate.name+' ':'')+'未开放。可等待开放，无需重装。');
  return pending('功能开关与清单不一致，需重新核对。');
 }
 if(enabled===null||condition&&!['ready','unknown'].includes(condition))return pending('宿主未识别此入口或运行条件不明，需核对。');
 if(p.mode==='manual'&&(enabled===true||listed===true))
  return result('按需调用','不自动匹配任务。需要时请显式指定技能，使用前确认所需工具。');
 if(listed!==true)return pending(listed===false?'会话未列出，尚无足够证据解释。':'先在智能体内核对会话清单。');
 return condition==='ready'?result('正常可用','已核对声明的运行条件，未执行实际任务。'):
  result('会话可见','会话已列出此技能，运行条件需按具体任务确认。');
}
