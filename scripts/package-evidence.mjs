import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const key=p=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const relativeOK=p=>typeof p==='string'&&p.length>0&&!p.includes('\\')&&!p.startsWith('/')&&!p.includes(':')&&p.split('/').every(s=>s&&s!=='.'&&s!=='..');
const excluded=p=>p.split('/').some(s=>s==='.git'||s==='node_modules');

// Read-only evidence, not a semantic safety scanner. Explicit roots only.
export function snapshot({root,scope_id,limits={}}){
 if(!path.isAbsolute(root)||typeof scope_id!=='string'||!scope_id.trim())throw Error('EXPLICIT_ROOT_AND_SCOPE_REQUIRED');
 const budget={maxFiles:2000,maxDirectories:1000,maxDepth:12,maxFileBytes:2097152,maxTotalBytes:16777216,...limits};
 for(const n of Object.values(budget))if(!Number.isInteger(n)||n<1)throw Error('INVALID_LIMIT');
 root=path.resolve(root);const st=fs.lstatSync(root);
 if(!st.isDirectory()||st.isSymbolicLink()||key(fs.realpathSync(root))!==key(root))throw Error('UNSAFE_ROOT');
 const files=[],gaps=[];let directories=0,bytesRead=0,enumerationComplete=true;
 function gap(relative,code,enumeration=false){gaps.push({relative_path:relative,code});if(enumeration)enumerationComplete=false;}
 function walk(dir,depth){
  const rel=path.relative(root,dir).replaceAll('\\','/');
  if(depth>budget.maxDepth||directories>=budget.maxDirectories){gap(rel,'DIRECTORY_LIMIT',true);return;}
  directories++;
  let entries;try{const s=fs.lstatSync(dir);if(s.isSymbolicLink()||!s.isDirectory()||key(fs.realpathSync(dir))!==key(dir))throw Error('UNSAFE_DIRECTORY');entries=fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name));}catch(e){gap(rel,e.code??e.message,true);return;}
  for(const e of entries){
   const full=path.join(dir,e.name),relative=path.relative(root,full).replaceAll('\\','/');
   if(excluded(relative))continue;
   if(files.length>=budget.maxFiles){gap(relative,'FILE_COUNT_LIMIT',true);break;}
   if(e.isSymbolicLink()){gap(relative,'LINK_SKIPPED',true);continue;}
   if(e.isDirectory()){walk(full,depth+1);continue;}
   const row={relative_path:relative,state:'unknown'};files.push(row);let fd;
   try{
    const s=fs.lstatSync(full);
    if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||key(fs.realpathSync(full))!==key(full))throw Error('UNSAFE_FILE');
    if(s.size>budget.maxFileBytes)throw Error('FILE_BYTE_LIMIT');
    if(s.size>=budget.maxTotalBytes-bytesRead)throw Error('TOTAL_BYTE_LIMIT');
    const capacity=Math.min(budget.maxFileBytes+1,budget.maxTotalBytes-bytesRead),buffer=Buffer.alloc(capacity);
    fd=fs.openSync(full,'r');let n=0,read;
    while(n<capacity&&(read=fs.readSync(fd,buffer,n,capacity-n,null))>0)n+=read;
    bytesRead+=n;if(n===capacity)throw Error('READ_BUDGET_LIMIT');
    const after=fs.fstatSync(fd);if(after.size!==s.size||after.mtimeMs!==s.mtimeMs||n!==s.size)throw Error('FILE_CHANGED_DURING_READ');
    Object.assign(row,{state:'hashed',sha256:hash(buffer.subarray(0,n)),byte_length:n});
   }catch(err){row.error=err.code??err.message;gap(relative,row.error);}finally{if(fd!==undefined)fs.closeSync(fd);}
  }
 }
 walk(root,0);
 return {schema_version:1,scope_id,root,observed_at:new Date().toISOString(),exclusions:['.git','node_modules'],files,gaps,enumeration_complete:enumerationComplete,hashing_complete:files.every(f=>f.state==='hashed'),limits:budget,bytes_read:bytesRead,atomic:false};
}
function validate(s){
 if(s?.schema_version!==1||typeof s.scope_id!=='string'||!Array.isArray(s.files)||!Array.isArray(s.exclusions)||typeof s.enumeration_complete!=='boolean')throw Error('INVALID_SNAPSHOT');
 const ids=new Set();for(const f of s.files){if(!relativeOK(f.relative_path)||ids.has(f.relative_path)||!['hashed','unknown'].includes(f.state)||(f.state==='hashed'&&!/^[a-f0-9]{64}$/i.test(f.sha256)))throw Error('INVALID_SNAPSHOT_FILE');ids.add(f.relative_path);}
}
export function comparePackages(saved,current){
 validate(saved);validate(current);
 if(saved.scope_id!==current.scope_id||JSON.stringify(saved.exclusions)!==JSON.stringify(current.exclusions))throw Error('INCOMPARABLE_SCOPE');
 const old=new Map(saved.files.map(f=>[f.relative_path,f])),now=new Map(current.files.map(f=>[f.relative_path,f]));
 return {scope_id:current.scope_id,previous_observed_at:saved.observed_at,observed_at:current.observed_at,coverage:{saved_enumeration:saved.enumeration_complete,current_enumeration:current.enumeration_complete,exclusions:current.exclusions,atomic:false},files:[...new Set([...old.keys(),...now.keys()])].sort().map(p=>{
  const a=old.get(p),b=now.get(p);let state;
  if(!a)state=saved.enumeration_complete?'added':'newly_observed';
  else if(!b)state=current.enumeration_complete?'absent_in_scope':'unknown';
  else state=a.state==='hashed'&&b.state==='hashed'?(a.sha256.toLowerCase()===b.sha256.toLowerCase()?'unchanged':'changed'):'unknown';
  return {relative_path:p,state,...b?.state==='unknown'?{read_error:b.error}: {}};
 })};
}
if(process.argv[1]&&key(process.argv[1])===key(fileURLToPath(import.meta.url)))try{
 const chunks=[];let n=0;for await(const b of process.stdin){n+=b.length;if(n>4194304)throw Error('INPUT_LIMIT');chunks.push(b);}const request=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 console.log(JSON.stringify(request.operation==='compare'?comparePackages(request.saved,request.current):snapshot(request),null,2));
}catch(e){console.error(JSON.stringify({error:e.message,read_only:true}));process.exitCode=1;}
