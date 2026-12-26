import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readState,changeState} from './state.mjs';
import {inventory} from './inventory.mjs';
import {discover,scanDashboard,startLocal,explorer} from './local-dashboard.mjs';

const hash=s=>createHash('sha256').update(s).digest('hex').slice(0,24);
const self=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args=process.argv.slice(2);
if(args.includes('--help')){
 console.log('node scripts/start.mjs [--project PATH] [--snapshot]');process.exit(0);
}
const snapshot=args.includes('--snapshot')||process.platform!=='win32';
const rest=args.filter(x=>x!=='--snapshot');
if(rest.length&&(rest.length!==2||rest[0]!=='--project'))throw Error('Expected --project PATH');
const project=rest.length?fs.realpathSync(rest[1]):null;
if(project&&!fs.statSync(project).isDirectory())throw Error('PROJECT_DIRECTORY_REQUIRED');
const home=os.homedir(),codex=path.resolve(process.env.CODEX_HOME||path.join(home,'.codex'));
const store=path.join(home,'.ac-skills-manager-local',project?hash(project):'default');
fs.mkdirSync(store,{recursive:true,mode:0o700});
const context={owner:'local',environment:'codex-local',project:project||store,
 host:{id:'codex',label:'Codex',surface:'local',version:'unknown',invocation_prefix:'$'}};
const scope={owner:context.owner,environment:context.environment,project:context.project};
const config={context,stateParent:store,roots:[{kind:'skill',path:self}],
 collections:[path.join(codex,'skills'),path.join(codex,'skills/.system'),path.join(home,'.agents/skills'),
 ...(project?[path.join(project,'.agents/skills'),path.join(project,'.codex/skills')]:[])],
 coverage:'本机直接安装目录及小管家自身。未读取会话清单或插件缓存，实际可见性请在智能体内核实。'};
const {roots}=discover(config);
const saved=readState(store),known=new Set(saved.records.map(r=>r.data.location));
const scan=inventory({roots});
const records=[];
for(const e of scan.entries){
 if(e.read_state!=='read'||!e.name||e.name.length>160||known.has(e.path))continue;
 const id='local-'+hash(e.path),at=scan.observed_at;
 records.push({id,kind:'skill',scope,status:'active',links:[],basis:{type:'observation',statement:'读取本机技能入口，未执行技能。',at},
 data:{type:'identity',instance_id:id,subject_id:id,previous_locations:[],location:e.path,
 name:e.name,title:e.title||e.name,description:e.description||'',version:e.declarations?.version,
 presence:'observed_file',last_comparison:{current_sha256:e.main_file_sha256,observed_at:at}}});
}
if(records.length+saved.records.filter(r=>r.data.type==='identity').length>300)throw Error('超过单页 300 项上限，请按范围分批盘点。');
if(records.length)changeState(store,{operation:'put',expected_revision:saved.revision,records});
console.log('本机档案目录',store);
if(snapshot){
 const output=path.join(store,'dashboard-'+Date.now()+'.html');
 fs.writeFileSync(output,scanDashboard(config).html,{flag:'wx',mode:0o600});console.log(output);
}else{
 const app=await startLocal(config,{saveTo:store});
 try{await explorer(app.url);}catch(e){app.close();throw e;}
}
