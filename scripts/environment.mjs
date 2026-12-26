import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readState,changeState} from './state.mjs';
export function observeEnvironment({host,scope,paths=[],observations=[],now=new Date().toISOString()}){
 if(!host?.id||!host.surface||!scope||!['owner','environment','project'].every(k=>typeof scope[k]==='string'&&scope[k]&&scope[k]!=='*'))throw Error('EXPLICIT_HOST_AND_SCOPE_REQUIRED');
 const facts=observations.map(o=>{if(!['supported','limited','unsupported','unknown'].includes(o.status)||!o.capability||!o.evidence)throw Error('ENVIRONMENT_EVIDENCE_REQUIRED');return {capability:o.capability,status:o.status,evidence:o.evidence};});
 for(const p of paths){if(!path.isAbsolute(p))throw Error('ABSOLUTE_PATH_REQUIRED');for(const [name,mode] of [['read',fs.constants.R_OK],['write',fs.constants.W_OK]]){let status='unknown';try{fs.accessSync(p,mode);status='supported';}catch{}facts.push({capability:name,status,evidence:'当前执行进程对已指定路径的'+name+'访问检查：'+p+'；不代表其他路径或宿主授权'});}}
 const key=crypto.createHash('sha256').update(JSON.stringify([scope,host.id,host.surface,host.version??'unknown'])).digest('hex').slice(0,20);
 return {id:'env-profile-'+key,kind:'environment',scope,status:'active',basis:{type:'observation',statement:'当前会话已识别宿主及显式范围的只读能力检查；未写入输入框或申请权限',at:now},links:[],data:{contract:1,type:'environment_profile',subject_id:'host-'+host.id,host:{id:host.id,label:host.label||host.id,surface:host.surface,version:host.version||'unknown'},observed_at:now,observations:facts}};
}
export function saveEnvironment(root,input){const next=observeEnvironment(input),state=readState(root),old=state.records.find(r=>r.id===next.id);const semantic=d=>JSON.stringify({host:d.host,observations:d.observations});if(old&&semantic(old.data)===semantic(next.data))return {changed:false,record:old};const result=changeState(root,{operation:'put',expected_revision:state.revision,records:[next]});return {changed:true,revision:result.revision,record:readState(root).records.find(r=>r.id===next.id)};}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const [inputFile,root]=process.argv.slice(2);if(!path.isAbsolute(inputFile||''))throw Error('ABSOLUTE_INPUT_REQUIRED');const input=JSON.parse(fs.readFileSync(inputFile,'utf8').replace(/^\uFEFF/,''));console.log(JSON.stringify(root?saveEnvironment(root,input):observeEnvironment(input),null,2));}catch(e){console.error(JSON.stringify({ok:false,error:e.message}));process.exitCode=1;}
}
