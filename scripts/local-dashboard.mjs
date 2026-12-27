import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readState} from './state.mjs';
import {dashboardFromRecords,renderDashboard} from './dashboard.mjs';
import {inspectSkills} from './checkup.mjs';

const key=p=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
const valid=(p,dir=false)=>{
 try{
  const st=fs.lstatSync(p);
  return !st.isSymbolicLink()&&key(fs.realpathSync(p))===key(p)&&(dir?st.isDirectory():st.isFile()&&st.nlink===1);
 }catch{return false;}
};
export function discover(config){
 const roots=new Map(config.roots.map(r=>[key(r.path),r]));
 const gaps=[];
 for(const base of config.collections||[]){
  if(!fs.existsSync(base))continue;
  if(!valid(base,true)){gaps.push('目录已变更或无法读取');continue;}
  for(const item of fs.readdirSync(base,{withFileTypes:true})){
   const p=path.join(base,item.name);
   if(item.isSymbolicLink()){
    try{if(!roots.has(key(fs.realpathSync(p))))gaps.push('未核实的目录链接');}catch{gaps.push('链接目标不可读');}
    continue;
   }
   if(!item.isDirectory()||roots.has(key(p))||item.name.startsWith('.'))continue;
   if(valid(path.join(p,'SKILL.md')))roots.set(key(p),{path:p,kind:'skill'});
  }
 }
 return {roots:[...roots.values()],gaps};
}
export function scanDashboard(config,previous=config.previous){
 const {context}=config;
 const {records}=readState(config.stateParent||context.project);
 const {roots,gaps}=discover(config);
 const view=dashboardFromRecords(records,context,{},{host:context.host});
 inspectSkills(view,roots,records,{previous,examples:config.examples,required:config.required,
  coverage:config.coverage,visibilityAt:config.visibilityAt,gaps});
 if(view.skills.length&&!view.checkup.entries)throw Error('EMPTY_SCAN');
 view.archive={skill_version:'1.20.0',inventory_verified_at:view.checkup.at};
 const allowed=new Set(roots.filter(r=>r.kind==='skill').map(r=>key(r.path)));
 const dirs=new Map();
 for(const s of view.skills){
  if(!s.location||path.basename(s.location)!=='SKILL.md')continue;
  const dir=path.dirname(s.location);
  if(allowed.has(key(dir))&&valid(dir,true)&&valid(s.location))dirs.set(s.id,dir);
 }
 return {view,dirs,html:renderDashboard(view)};
}
export function explorer(target){
 if(process.platform!=='win32')return Promise.reject(Error('WINDOWS_REQUIRED'));
 return new Promise((resolve,reject)=>{
  const child=spawn(path.join(process.env.SystemRoot,'explorer.exe'),[target],{shell:false,stdio:'ignore'});
  child.once('error',reject);child.once('spawn',()=>{child.unref();resolve();});
 });
}
// Only injected into the authenticated loopback page, never into reports or fragments.
function connect(){
 const root=document.getElementById('skill-family');
 const button=root.querySelector('[data-rescan]');
 button.textContent='↻ 重新检测';button.title='重新检查本机文件并生成报告';
 root.localAction=async (action,id='')=>{
  const response=await fetch('./'+action,{method:'POST',headers:{'X-Skill-Action':'1'},body:id,signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error('LOCAL_ACTION_FAILED');
 };
 requestAnimationFrame(()=>{if(sessionStorage.getItem('completed')===location.pathname){
  sessionStorage.removeItem('completed');
  const status=root.querySelector('[data-local-status]');
  status.textContent='重新检测完成，已刷新报告。';status.hidden=false;
  setTimeout(()=>{if(status.textContent.startsWith('重新检测完成'))status.hidden=true;},4000);
 }});
}
export async function startLocal(config,{open=explorer,scan=scanDashboard,saveTo,ttl=1800000}={}){
 let current=await scan(config),busy=false,origin,timer;
 const base='/'+randomBytes(24).toString('hex')+'/';
 const renew=()=>{clearTimeout(timer);timer=setTimeout(()=>server.close(),ttl);timer.unref();};
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('X-Content-Type-Options','nosniff');
  const end=(code,body='')=>{res.writeHead(code);res.end(body)};
  if('http://'+req.headers.host!==origin||!req.url.startsWith(base))return end(404);
  if(req.method==='GET'&&req.url===base){
   renew();res.setHeader('Content-Type','text/html; charset=utf-8');
   const html=current.html.replace("default-src 'none';","default-src 'none'; connect-src 'self';");
   return end(200,html.replace(/<\/body><\/html>$/,()=>'<script>('+connect.toString()+')()</script></body></html>'));
  }
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-skill-action']!=='1')return end(403);
  if(busy)return end(409);
  busy=true;
  try{
   let id='';
   for await(const chunk of req){if(id.length+chunk.length>256)return end(413);id+=chunk;}
   renew();
   if(req.url===base+'folder'){
    const dir=current.dirs.get(id);
    if(!dir||!valid(dir,true)||!valid(path.join(dir,'SKILL.md')))return end(404);
    await open(dir);return end(204);
   }
   if(req.url!==base+'rescan'||id)return end(400);
   const next=await scan(config,current.view.checkup.startup);
   if(saveTo){
    if(!valid(saveTo,true))throw Error('OUTPUT_UNAVAILABLE');
    const out=path.join(saveTo,'技能小管家-'+Date.now()+'.html');
    fs.writeFileSync(out,next.html,{flag:'wx'});
   }
   current=next;return end(204);
  }catch{return end(500);}
  finally{busy=false;}
 });
 server.requestTimeout=15000;
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 origin='http://127.0.0.1:'+server.address().port;
 renew();
 return {url:origin+base,close:()=>{clearTimeout(timer);server.close();server.closeAllConnections();}};
}
if(process.argv[1]&&key(process.argv[1])===key(fileURLToPath(import.meta.url))){
 const file=path.resolve(process.argv[2]),config=JSON.parse(fs.readFileSync(file,'utf8'));
 const saveTo=path.join(path.dirname(file),'检测报告');
 if(!fs.existsSync(saveTo))fs.mkdirSync(saveTo);
 const executable=process.argv[3]==='--codex-host'?process.argv[4]:null;
 const scan=executable?async(c,previous)=>{
  const {refreshHost}=await import('./host-check.mjs');
  return scanDashboard(await refreshHost(c,executable),previous);
 }:scanDashboard;
 const local=await startLocal(config,{saveTo,scan});
 try{await explorer(local.url);}catch(e){local.close();throw e;}
}
