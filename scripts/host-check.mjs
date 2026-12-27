import path from 'node:path';
import {spawn} from 'node:child_process';
import {hostEvidence} from './health.mjs';

// Only a trusted executable explicitly supplied by the launcher, never a scope/skill value.
export function queryCodex(executable,project){
 if(!path.isAbsolute(executable)||!/^codex(?:\.exe)?$/i.test(path.basename(executable)))throw Error('CODEX_PATH_REQUIRED');
 return new Promise((resolve,reject)=>{
  const p=spawn(executable,['app-server'],{cwd:project,windowsHide:true,shell:false,stdio:['pipe','pipe','ignore']});
  const timer=setTimeout(()=>finish(),8000);
  let done=false,buffer='',size=0,listing,features;
  function finish(result){
   if(done)return;
   done=true;clearTimeout(timer);p.kill();
   if(result)resolve(result);else reject(Error('HOST_UNVERIFIED'));
  }
  function send(method,params,id){p.stdin.write(JSON.stringify({method,params,id})+'\n');}
  for(const stream of [p,p.stdin,p.stdout])stream.on('error',()=>finish());
  p.on('close',()=>finish());
  p.stdout.setEncoding('utf8').on('data',chunk=>{
   if((size+=chunk.length)>4194304)return finish();
   const lines=(buffer+chunk).split('\n');buffer=lines.pop();
   for(const line of lines){
    try{
     const x=JSON.parse(line);
     if(x.id===1&&x.result){
      send('initialized',{});
      send('skills/list',{cwds:[project]},2);
      send('experimentalFeature/list',{limit:500},3);
     }else if(x.id===2){
      const row=x.result?.data?.[0];
      if(!row||row.errors?.length||!Array.isArray(row.skills))return finish();
      listing=row.skills;
     }else if(x.id===3)features=x.result?.data||[];
     if(listing&&features)return finish({listing,features});
    }catch{return finish();}
   }
  });
  send('initialize',{clientInfo:{name:'ac_skills_manager',version:'1.20.0'}},1);
 });
}

export async function refreshHost(config,executable){
 let data;
 try{data=await queryCodex(executable,config.context.project);}catch{}
 const roots=config.roots.map(root=>{
  if(!root.verifyHost)return root;
  const next={...root,health:{}}; // probe failure must not reuse an earlier explanation
  if(!data)return next;
  try{
   const proof=hostEvidence(root.path,data.listing);
   if(!proof)return next;
   const gate=root.featureGate;
   if(gate&&proof.enabled===null&&gate.main===proof.main&&gate.policy===proof.policy&&
      data.features.some(f=>f.name===gate.name&&f.enabled===false))proof.condition='gated';
   next.health=proof;
  }catch{}
  return next;
 });
 return {...config,roots};
}
