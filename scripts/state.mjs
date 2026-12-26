import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {validateDomain} from './domain.mjs';
import {semanticRecord,isEvent} from './queries.mjs';
const MAX=4194304,OWNER='ac-skills-manager';
const key=p=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
const fail=code=>{throw Object.assign(Error(code),{code});};
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const text=(s,max=12000)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
const kinds=['rule','environment','skill','decision','reminder','operation'];
const statuses=['active','pending','superseded','withdrawn','resolved'];
function safe(p,directory){const st=fs.lstatSync(p);if(st.isSymbolicLink()||key(fs.realpathSync(p))!==key(p)||(directory?!st.isDirectory():!st.isFile()||st.nlink!==1))fail('UNSAFE_PATH');return st;}
function location(root){if(!path.isAbsolute(root))fail('ABSOLUTE_PATH_REQUIRED');root=path.resolve(root);safe(root,true);if(fs.existsSync(path.join(root,'SKILL.md')))fail('STATE_INSIDE_SKILL');return {root,dir:path.join(root,'.ac-skills-manager'),file:path.join(root,'.ac-skills-manager','state.json')};}
function readFile(p){if(safe(p,false).size>MAX)fail('SIZE_LIMIT');const fd=fs.openSync(p,'r');try{const b=Buffer.alloc(MAX+1);let total=0,n;while(total<b.length&&(n=fs.readSync(fd,b,total,b.length-total,null))>0)total+=n;if(total>MAX)fail('SIZE_LIMIT');return new TextDecoder('utf-8',{fatal:true}).decode(b.subarray(0,total));}finally{fs.closeSync(fd);}}
function checkDir(loc){if(!fs.existsSync(loc.dir))return false;safe(loc.dir,true);return true;}
function validateRecord(r){
 if(!obj(r)||Object.keys(r).some(k=>!['id','kind','scope','status','basis','links','subject_refs','data','updated_at'].includes(k)))fail('INVALID_RECORD');
 if(!text(r.id,180)||!kinds.includes(r.kind)||!statuses.includes(r.status)||!obj(r.scope)||!text(r.scope.owner,180)||!text(r.scope.environment,180)||!text(r.scope.project,2048))fail('INVALID_RECORD_SCOPE');
 if(!obj(r.basis)||!['user','observation','inference'].includes(r.basis.type)||!text(r.basis.statement)||!text(r.basis.at,80)||!Number.isFinite(Date.parse(r.basis.at)))fail('INVALID_BASIS');
 if(!Array.isArray(r.links)||r.links.length>100||r.links.some(v=>!text(v,180))||!obj(r.data)||!text(r.updated_at,80)||!Number.isFinite(Date.parse(r.updated_at)))fail('INVALID_RECORD_DATA');
 if(r.kind==='rule'&&r.status==='active'&&r.basis.type!=='user')fail('RULE_REQUIRES_USER_CONFIRMATION');
 if(r.kind==='decision'&&r.basis.type!=='user')fail('DECISION_REQUIRES_USER');
 if(r.kind==='rule'&&r.status==='active'&&r.data.match){
  const m=r.data.match;if(!obj(m)||!['glob','suffix','exact'].includes(m.mode)||!['name','display_name','title','folder','auto'].includes(m.field)||!text(m.value,200))fail('INVALID_MATCH_RULE');
  if(!['self_created','candidate'].includes(r.data.category))fail('INVALID_RULE_CATEGORY');
 }
 validateDomain(r);
 if(r.subject_refs!==undefined&&(!Array.isArray(r.subject_refs)||r.subject_refs.length>100||r.subject_refs.some(id=>!text(id,180))))fail('INVALID_SUBJECT_REFS');
}
function validate(s){if(!obj(s)||s.schema_version!==1||s.owner!==OWNER||!text(s.revision,180)||!Array.isArray(s.records)||s.records.length>2000)fail('INVALID_STORE');const ids=new Set();for(const r of s.records){validateRecord(r);if(ids.has(r.id))fail('DUPLICATE_ID');ids.add(r.id);}for(const r of s.records)if([...r.links,...(r.subject_refs??[])].some(id=>!ids.has(id)))fail('DANGLING_LINK');}
export function readState(root){const loc=location(root);if(!checkDir(loc))return {state:'absent',revision:null,records:[]};if(!fs.existsSync(loc.file)){if(fs.existsSync(path.join(loc.dir,'state.pending.json'))||fs.existsSync(path.join(loc.dir,'state.lock')))fail('INCOMPLETE_WRITE');return {state:'absent',revision:null,records:[]};}const s=JSON.parse(readFile(loc.file));validate(s);return {state:'present',...s};}
export function changeState(root,request){
 const loc=location(root);if(!obj(request)||!['put','forget'].includes(request.operation)||!Object.hasOwn(request,'expected_revision')||Object.keys(request).some(k=>!['operation','expected_revision','records','ids'].includes(k)))fail('INVALID_REQUEST');
 if(request.expected_revision!==null&&!text(request.expected_revision,180))fail('INVALID_REVISION');
 if(request.operation==='put'&&(!Array.isArray(request.records)||!request.records.length||request.records.length>320||request.ids!==undefined))fail('INVALID_REQUEST');
 if(request.operation==='forget'&&(!Array.isArray(request.ids)||!request.ids.length||request.ids.length>200||request.ids.some(id=>!text(id,180))||request.records!==undefined))fail('INVALID_REQUEST');
 const lock=path.join(loc.dir,'state.lock'),pending=path.join(loc.dir,'state.pending.json');let owned=false,temp=false,attempted=false,result,error;const cleanup=[];
 try{
  if(!checkDir(loc))fs.mkdirSync(loc.dir);
  const l=fs.openSync(lock,'wx',0o600);owned=true;fs.closeSync(l);
  if(fs.existsSync(pending))fail('INCOMPLETE_WRITE');
  // Own empty lock is not a failed previous transaction.
  const old=fs.existsSync(loc.file)?readState(root):{revision:null,records:[]};
  if(old.revision!==request.expected_revision)fail('REVISION_CONFLICT');
  const records=new Map(old.records.map(r=>[r.id,r]));const affected=[],semanticChanges=[],seen=new Set();const now=new Date().toISOString();
  if(request.operation==='put')for(const input of request.records){const r={...input,updated_at:now};validateRecord(r);if(seen.has(r.id))fail('DUPLICATE_ID');seen.add(r.id);const previous=records.get(r.id);if(!previous||semanticRecord(previous)!==semanticRecord(r))semanticChanges.push(r.id);records.set(r.id,r);affected.push(r.id);}
  else for(const id of request.ids){if(!records.has(id))fail('RECORD_NOT_FOUND');records.delete(id);affected.push(id);}
  if(request.operation==='put')for(const r of records.values())if(r.links.some(id=>!records.has(id)))fail('DANGLING_LINK');
  // Dependents are invalidated, never silently left authoritative after a correction.
  const invalidated=[];const changed=new Set(request.operation==='forget'?affected:semanticChanges);let progress=true;
  while(progress){progress=false;for(const [id,r] of records){const refs=request.operation==='forget'?[...r.links,...(r.subject_refs??[])]:isEvent(r)?[]:r.links;if(changed.has(id)||!refs.some(x=>changed.has(x)))continue;changed.add(id);invalidated.push(id);if(request.operation==='forget')records.delete(id);else records.set(id,{...r,status:r.status==='active'?'pending':r.status,links:r.links.filter(x=>records.has(x)),updated_at:now});progress=true;}}
  // Forget also removes links from simultaneously affected records (no hidden history).
  for(const [id,r] of records)records.set(id,{...r,links:r.links.filter(x=>records.has(x))});
  const next={schema_version:1,owner:OWNER,revision:crypto.randomUUID(),updated_at:now,records:[...records.values()]};validate(next);
  const bytes=JSON.stringify(next,null,2)+'\n';if(Buffer.byteLength(bytes)>MAX)fail('SIZE_LIMIT');
  const fd=fs.openSync(pending,'wx',0o600);temp=true;try{fs.writeFileSync(fd,bytes,'utf8');fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  if(readFile(pending)!==bytes)fail('VERIFY_FAILED');
  if((fs.existsSync(loc.file)?readState(root).revision:null)!==old.revision)fail('REVISION_CONFLICT');
  location(root);safe(loc.dir,true);if(fs.existsSync(loc.file))safe(loc.file,false);
  attempted=true;fs.renameSync(pending,loc.file);temp=false;
  const actual=readState(root);if(actual.revision!==next.revision||JSON.stringify(actual.records)!==JSON.stringify(next.records))fail('READBACK_FAILED');
  result={ok:true,commit_state:'verified',revision:actual.revision,affected,semantic_changes:semanticChanges,invalidated,store:loc.file,records:actual.records};
 }catch(e){error=e;}finally{for(const [own,p] of [[temp,pending],[owned,lock]])if(own){try{fs.unlinkSync(p);}catch(e){cleanup.push({path:p,error:e.code});}}}
 if(error){error.commit_state=attempted?'unknown':'not_committed';error.cleanup=cleanup;throw error;}return {...result,cleanup};
}
async function main(){const [op,root,...rest]=process.argv.slice(2);if(op==='--help'){console.log('node state.mjs read ABS_STATE_PARENT | write ABS_STATE_PARENT < request.json');return;}if(rest.length||!['read','write'].includes(op)||!root)fail('EXPECTED_OPERATION_AND_ROOT');if(op==='read'){console.log(JSON.stringify(readState(root),null,2));return;}const chunks=[];let size=0;for await(const b of process.stdin){size+=b.length;if(size>MAX)fail('SIZE_LIMIT');chunks.push(b);}console.log(JSON.stringify(changeState(root,JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)))),null,2));}
if(process.argv[1]&&key(process.argv[1])===key(fileURLToPath(import.meta.url)))try{await main();}catch(e){console.error(JSON.stringify({ok:false,error:e.code??e.name,commit_state:e.commit_state??'not_committed',cleanup:e.cleanup??[]}));process.exitCode=1;}
